#!/usr/bin/env node
/**
 * n8n Workflow Blueprint Validator (Doctrine 0 & AA-005 Guardrails).
 *
 * Usage:
 *   node scripts/validate-n8n-workflows.mjs [path...]
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ALLOWED_DELIVERY_MODES = new Set(['draft-only', 'read-only', 'gate-only'])

const SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{16,}/,
  /\bre_[A-Za-z0-9_]{16,}/,
  /\bghp_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bBearer\s+[A-Za-z0-9._-]{16,}/,
]

// Executable webhook endpoints only: Slack/Discord ingress hosts, or an
// http(s) URL whose path segment is literally /webhook or /webhooks.
// Mentions of "webhook" in documentation prose, query params, or parameter
// strings are not endpoints and must not trip this guard.
const RAW_WEBHOOK_URL_RES = [
  /https?:\/\/hooks\.slack\.com\//i,
  /https?:\/\/(?:[a-z0-9-]+\.)?discord(?:app)?\.com\/api\/webhooks\//i,
  /https?:\/\/[^\s"'/]+\/(?:webhooks?)(?:\/|$)/i,
]

export function validateWorkflow(workflow, fileName = 'workflow.json') {
  const errors = []
  const raw = JSON.stringify(workflow)

  if (!workflow || typeof workflow !== 'object' || Array.isArray(workflow)) {
    return [`${fileName}: workflow must be a JSON object`]
  }

  if (typeof workflow.name !== 'string' || !workflow.name.trim()) {
    errors.push(`${fileName}: missing non-empty workflow name`)
  }

  if (workflow.active !== false) {
    errors.push(`${fileName}: blueprint must ship with active === false`)
  }

  if (!workflow.meta || workflow.meta.doctrine0Gate !== true) {
    errors.push(`${fileName}: meta.doctrine0Gate must be true`)
  }

  if (!workflow.meta || !ALLOWED_DELIVERY_MODES.has(workflow.meta.deliveryMode)) {
    errors.push(`${fileName}: meta.deliveryMode must be one of draft-only, read-only, gate-only`)
  }

  if (!Array.isArray(workflow.nodes) || workflow.nodes.length === 0) {
    errors.push(`${fileName}: nodes must be a non-empty array`)
  }

  if (!workflow.connections || typeof workflow.connections !== 'object' || Array.isArray(workflow.connections)) {
    errors.push(`${fileName}: connections must be an object`)
  }

  for (const re of SECRET_PATTERNS) {
    if (re.test(raw)) {
      errors.push(`${fileName}: contains hardcoded credential pattern (${re.source})`)
    }
  }

  if (RAW_WEBHOOK_URL_RES.some((re) => re.test(raw))) {
    errors.push(`${fileName}: must not embed executable webhook URLs`)
  }

  const nodeNames = new Set()
  if (Array.isArray(workflow.nodes)) {
    for (const node of workflow.nodes) {
      if (!node || typeof node.name !== 'string' || !node.name.trim()) {
        errors.push(`${fileName}: every node must declare a non-empty name`)
        continue
      }
      if (nodeNames.has(node.name)) {
        errors.push(`${fileName}: duplicate node name "${node.name}"`)
      }
      nodeNames.add(node.name)

      if (node.type === 'n8n-nodes-base.webhook') {
        const auth = node.parameters?.authentication
        if (!auth || auth === 'none') {
          errors.push(`${fileName}: webhook node "${node.name}" must enforce authentication (AA-005)`)
        }
        if (!node.credentials || Object.keys(node.credentials).length === 0) {
          errors.push(`${fileName}: webhook node "${node.name}" must declare credential bindings`)
        }
      }
    }
  }

  if (workflow.connections && typeof workflow.connections === 'object') {
    for (const [source, outputs] of Object.entries(workflow.connections)) {
      if (!nodeNames.has(source)) {
        errors.push(`${fileName}: connection source "${source}" does not exist in nodes[]`)
      }
      if (!outputs || typeof outputs !== 'object') continue
      for (const groups of Object.values(outputs)) {
        if (!Array.isArray(groups)) continue
        for (const targets of groups) {
          if (!Array.isArray(targets)) continue
          for (const edge of targets) {
            if (!edge || !nodeNames.has(edge.node)) {
              errors.push(`${fileName}: connection target "${edge?.node}" from "${source}" does not exist in nodes[]`)
            }
          }
        }
      }
    }
  }

  return errors
}

function collectJsonFiles(targets) {
  const files = []
  for (const target of targets) {
    const resolved = path.resolve(target)
    if (!fs.existsSync(resolved)) throw new Error(`Target does not exist: ${target}`)
    const stat = fs.statSync(resolved)
    if (stat.isFile()) {
      files.push(resolved)
    } else if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(resolved, { withFileTypes: true })) {
        if (entry.isFile() && entry.name.endsWith('.json')) {
          files.push(path.join(resolved, entry.name))
        }
      }
    }
  }
  return files.sort()
}

const isMain =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (isMain) {
  const targets = process.argv.slice(2)
  const files = collectJsonFiles(targets.length ? targets : ['workflows/n8n'])
  if (files.length === 0) {
    console.error('No n8n workflow JSON files found.')
    process.exit(1)
  }
  const allErrors = []
  for (const file of files) {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    allErrors.push(...validateWorkflow(parsed, path.basename(file)))
  }
  if (allErrors.length > 0) {
    console.error(`n8n blueprint validation FAILED (${allErrors.length} error(s)):`)
    for (const err of allErrors) console.error(`  - ${err}`)
    process.exit(1)
  }
  console.log(`n8n blueprint validation PASSED: ${files.length} workflow(s) clean (active=false, Doctrine 0 gated).`)
}
