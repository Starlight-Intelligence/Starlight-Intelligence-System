import hashlib
import importlib.util
from pathlib import Path
import json
import unittest

spec = importlib.util.spec_from_file_location('gate', Path(__file__).parents[1] / 'merge_review_gate.py')
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
HEAD = 'a' * 40
FILES = [{'filename': 'core/lib/format.js', 'status': 'modified'}]


def receipt(**changes):
    report = 'PASS: Independently inspected supplied security source; no blocking defect found.'
    body = {'repository': 'frankxai/starlight-agent-config', 'pr': 110,
            'headSha': HEAD, 'maker': 'codex', 'provider': 'antigravity', 'verdict': 'PASS',
            'blockingFindings': [], 'reviewedFiles': ['core/lib/format.js'],
            'review': report, 'reviewSha256': hashlib.sha256(report.encode()).hexdigest(),
            'packetSha256': 'b' * 64, 'resolution': 'No blocking findings; static review only.'}
    body.update(changes)
    return {'id': 123, 'user': {'login': 'frankxai'}, 'author_association': 'OWNER',
            'performed_via_github_app': {'slug': 'cursor'},
            'created_at': '2026-10-13T07:00:00Z', 'updated_at': '2026-10-13T07:00:00Z',
            'edit_history_checked': True, 'last_edited_at': None, 'content_edit_count': 0,
            'body': gate.MARKER + json.dumps(body)}


ESTATE_PANEL = ['@cf/zai-org/glm-5.3', '@cf/deepseek-ai/deepseek-v4.1-flash-1017']
# The panel the estate reviewer publishes for a claude-code receipt. Its families
# include the receipt's own provider; that is the real shape of the emitter's run.
CLAUDE_PANEL = ['@cf/anthropic/claude-sonnet-4-5', '@cf/zai-org/glm-5.3']
CODEX_PANEL = ['@cf/openai/gpt-oss-120b', '@cf/zai-org/glm-5.3']
ESTATE_RUN_ID = 4242


def estate_receipt(**changes):
    fields = {'reviewRunId': ESTATE_RUN_ID}
    fields.update(changes)
    comment = receipt(**fields)
    comment['user']['login'] = 'starlight-review[bot]'
    comment['author_association'] = 'NONE'
    comment['performed_via_github_app'] = {'slug': 'starlight-review'}
    return comment


def estate_run(conclusion='success', annotations=0, findings=False, panel=None, sha=HEAD,
               name='Starlight Review', slug='starlight-review', status='completed',
               run_id=ESTATE_RUN_ID, include_id=True):
    panel = ESTATE_PANEL if panel is None else panel
    lines = ['**APPROVE**: every planned reviewer approved', '', '### Findings', '']
    if findings:
        lines += ['| Severity | Where | Finding | Seen by |',
                  '| --- | --- | --- | --- |',
                  '| high | `x.ts:1` | a surviving finding | 2 sources |']
    else:
        lines += ['None survived evidence checks.']
    lines += ['', '### Reviewers']
    lines += [f'- `{model}`: APPROVE, 100 tokens' for model in panel]
    run = {'name': name, 'head_sha': sha, 'status': status, 'conclusion': conclusion,
           'annotations_count': annotations, 'app': {'slug': slug},
           'output': {'summary': '\n'.join(lines)}}
    if include_id:
        run['id'] = run_id
    return run


class MergeReviewTests(unittest.TestCase):
    def evaluate(self, comments, files=FILES, auto_merge=None):
        return gate.evaluate('frankxai/starlight-agent-config', 110, HEAD, files, comments, auto_merge)[0]

    def test_sensitive_requires_real_receipt(self):
        self.assertFalse(self.evaluate([]))
        self.assertTrue(self.evaluate([receipt()]))
        self.assertTrue(self.evaluate([receipt(maker='jules', provider='codex')]))

    def test_only_frankxai_attests(self):
        for user_login in ['frankx-eth', 'jules', 'google-labs-jules[bot]']:
            comment = receipt()
            comment['user']['login'] = user_login
            self.assertFalse(self.evaluate([comment]))

    def test_self_review_never_counts(self):
        for seat in ['codex', 'claude-code', 'antigravity', 'cto']:
            with self.subTest(seat=seat):
                self.assertFalse(self.evaluate([receipt(maker=seat, provider=seat)]))

    def test_only_separate_seats_review(self):
        for provider in ['codex', 'claude-code', 'cto']:
            self.assertTrue(self.evaluate([receipt(maker='antigravity', provider=provider)]))
        for provider in ['jules', 'grok', 'gemini', 'claude', 'frankx-eth']:
            with self.subTest(provider=provider):
                self.assertFalse(self.evaluate([receipt(provider=provider)]))

    def test_high_risk_paths_need_cto_pass(self):
        for path in ['src/payments/checkout.ts', 'scripts/publish.mjs', 'lib/auth/session.ts',
                     'LICENSE', '.env.example', 'tools/merge-review/merge_review_gate.py',
                     'tools/jules-conductor/config.json', '.github/workflows/ci.yml',
                     'src/marketplace/catalog.ts']:
            with self.subTest(path=path):
                files = [{'filename': path, 'status': 'modified'}]
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))

    def test_bot_makers_are_attributable_but_never_review(self):
        path = 'site/pnpm-lock.yaml'
        files = [{'filename': path, 'status': 'modified'}]
        for bot in ['dependabot', 'github-actions']:
            with self.subTest(bot=bot):
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], maker=bot, provider='cto')], files))
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path], maker=bot, provider='codex')], files))
                self.assertFalse(self.evaluate([receipt(maker=bot, provider=bot)]))
                self.assertFalse(self.evaluate([receipt(provider=bot)]))
        self.assertFalse(self.evaluate([receipt(maker='dependabot[bot]', provider='cto')]))

    def test_grok_seats_are_makers_but_never_review(self):
        self.assertTrue(self.evaluate([receipt(maker='grok', provider='codex')]))
        self.assertFalse(self.evaluate([receipt(maker='grok', provider='grok')]))
        self.assertFalse(self.evaluate([receipt(provider='grok')]))
        path = 'tools/merge-review/merge_review_gate.py'
        files = [{'filename': path, 'status': 'modified'}]
        self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], maker='grok', provider='cto')], files))
        self.assertFalse(self.evaluate([receipt(reviewedFiles=[path], maker='grok', provider='codex')], files))

    def test_cto_authored_high_risk_needs_another_admitted_seat(self):
        path = 'tools/merge-review/merge_review_gate.py'
        files = [{'filename': path, 'status': 'modified'}]
        for provider in ['codex', 'claude-code', 'antigravity']:
            with self.subTest(provider=provider):
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], maker='cto', provider=provider)], files))
        self.assertFalse(self.evaluate([receipt(reviewedFiles=[path], maker='cto', provider='cto')], files))

    def test_finance_paths_need_cto_pass(self):
        for path in ['src/finance/pnl.ts', 'src/finance/entity-registry.ts',
                     'src/finance/revenue-sources/_shared.ts', 'lib/revenue/report.ts']:
            with self.subTest(path=path):
                files = [{'filename': path, 'status': 'modified'}]
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))

    def test_non_node_manifests_need_cto_pass(self):
        for path in ['crates/starlight-invariants/Cargo.toml', 'crates/starlight-invariants/Cargo.lock',
                     'templates/local-voice-companion-starter/pyproject.toml', 'uv.lock', 'poetry.lock',
                     'requirements.txt', 'requirements-dev.txt', 'go.mod', 'Gemfile.lock']:
            with self.subTest(path=path):
                self.assertTrue(gate.high_risk(path))
                files = [{'filename': path, 'status': 'modified'}]
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))

    def test_requirements_directory_needs_cto_pass(self):
        for path in ['requirements/base.txt', 'requirements/dev.in', 'services/api/requirements/prod.txt']:
            with self.subTest(path=path):
                self.assertTrue(gate.high_risk(path))
                files = [{'filename': path, 'status': 'modified'}]
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))
        self.assertFalse(gate.high_risk('docs/requirements/overview.md'))

    def test_cost_control_paths_need_cto_pass(self):
        for path in ['src/infra/cost-snapshot.ts', 'src/infra/cost-sources/openai.ts',
                     'src/infra/cost-sources/_shared.ts', 'cost-plane-config.template.json']:
            with self.subTest(path=path):
                self.assertTrue(gate.high_risk(path))
                files = [{'filename': path, 'status': 'modified'}]
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))

    def test_ledger_is_high_risk_unless_allowlisted(self):
        # Financial ledgers with no money word in the path stay high risk by default.
        for path in ['data/credit-ledger.jsonl', 'src/infra/cost-ledger.ts', 'finance/ledger.csv',
                     'src/budget/ledger.ts', 'tools/spend-ledger.json', 'data/ledger.jsonl',
                     'src/accounts/ledger.ts', 'tools/queen/ledger-archive.jsonl', 'src/ledgers/entries.ts',
                     'docs/research/source-ledger-tool.ts']:
            with self.subTest(path=path):
                self.assertTrue(gate.high_risk(path))
        for path in ['tools/queen/ledger.jsonl', 'docs/research/music-intelligence/source-ledger-2026-09.md',
                     'src/ledgers.ts', 'test/v01-ledgers.test.ts',
                     'docs/graph-engineering/loops/si-admit-verify-ship/ledger.md']:
            with self.subTest(path=path):
                self.assertFalse(gate.high_risk(path))

    def test_cost_cron_and_alexandria_paths_need_cto_pass(self):
        for path in ['scripts/cron/daily-cost-snapshot.ps1', 'scripts/cron/posix/daily-cost-snapshot.sh',
                     'src/alexandria/router.ts', 'src/alexandria/receipts.ts']:
            with self.subTest(path=path):
                self.assertTrue(gate.high_risk(path))
                files = [{'filename': path, 'status': 'modified'}]
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))

    def test_rename_out_of_high_risk_path_keeps_protection(self):
        path = 'src/neutral/thing.ts'
        files = [{'filename': path, 'previous_filename': 'src/payments/checkout.ts', 'status': 'renamed'}]
        self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
        self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))
        self.assertFalse(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files,
                                       auto_merge={'merge_method': 'merge'}))
        copied = [{'filename': 'docs/notes/x.md', 'previous_filename': 'src/finance/pnl.ts', 'status': 'copied'}]
        self.assertFalse(self.evaluate([], copied))

    def test_armed_auto_merge_fails_high_risk(self):
        path = 'src/payments/checkout.ts'
        files = [{'filename': path, 'status': 'modified'}]
        good = [receipt(reviewedFiles=[path], provider='cto')]
        self.assertTrue(self.evaluate(good, files))
        self.assertFalse(self.evaluate(good, files, auto_merge={'merge_method': 'squash'}))
        # Low-risk with auto-merge armed is still allowed after a separate PASS.
        self.assertTrue(self.evaluate([receipt()], auto_merge={'merge_method': 'squash'}))

    def test_instruction_files_are_high_risk(self):
        for path in ['AGENTS.md', 'CLAUDE.md', 'skills/foo/SKILL.md', 'docs/notes/AGENTS.md']:
            with self.subTest(path=path):
                files = [{'filename': path, 'status': 'modified', 'mode': '100644'}]
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))

    def test_high_risk_notes_lose_routine_exemption(self):
        for path in ['docs/notes/auth.md', 'docs/handovers/release.txt', 'docs/notes/payment.md']:
            with self.subTest(path=path):
                files = [{'filename': path, 'status': 'modified', 'mode': '100644'}]
                self.assertFalse(self.evaluate([], files))
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))

    def test_dependency_manifests_are_high_risk(self):
        for path in ['package.json', 'packages/x/package.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock']:
            with self.subTest(path=path):
                files = [{'filename': path, 'status': 'modified'}]
                self.assertFalse(self.evaluate([receipt(reviewedFiles=[path])], files))
                self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))

    def test_warn_is_not_a_pass(self):
        self.assertFalse(self.evaluate([receipt(verdict='WARN')]))

    def test_windows_marker_preserves_report_digest(self):
        report = ('PASS: Independently inspected the complete supplied security source.\r\n'
                  'Windows report line endings remain part of the verified report digest.')
        comment = receipt(review=report, reviewSha256=hashlib.sha256(report.encode()).hexdigest())
        comment['body'] = comment['body'].replace(gate.MARKER, gate.MARKER.replace('\n', '\r\n'), 1)
        self.assertTrue(self.evaluate([comment]))

    def test_invalid_marker_separators_deny(self):
        for separator in ['\r', ' \n', '\r\r\n', '\\n']:
            with self.subTest(separator=separator):
                comment = receipt()
                comment['body'] = comment['body'].replace(gate.MARKER, gate.MARKER.rstrip('\n') + separator, 1)
                self.assertFalse(self.evaluate([comment]))

    def test_routine_plain_text_passes_without_review(self):
        self.assertTrue(self.evaluate([], [{'filename': 'docs/notes/update.md',
                                           'status': 'modified', 'mode': '100644'}]))

    def test_routine_does_not_include_instruction_or_executable_paths(self):
        for filename, status, mode in [('docs/notes/AGENTS.md', 'modified', '100644'),
                                       ('docs/notes/SKILL.md', 'modified', '100644'),
                                       ('docs/notes/a.md', 'renamed', '100644'),
                                       ('docs/notes/a.md', 'modified', '120000'),
                                       ('docs/notes/a.md', 'modified', '100755'),
                                       ('docs/notes/../a.md', 'modified', '100644'),
                                       ('docs/notes/a.py', 'modified', '100644')]:
            with self.subTest(filename=filename, status=status, mode=mode):
                self.assertFalse(self.evaluate([], [{'filename': filename, 'status': status, 'mode': mode}]))

    def test_stale_incomplete_tampered_or_blocked_receipts_deny(self):
        for change in [{'headSha': 'c' * 40}, {'reviewedFiles': []},
                       {'blockingFindings': ['unfixed']}, {'reviewSha256': 'd' * 64},
                       {'provider': 'codex'}, {'maker': 'untrusted_maker'}, {'verdict': 'FAIL'}, {'pr': 111}, {'pr': '110'},
                       {'repository': 'attacker/repo'}, {'packetSha256': 'invalid'},
                       {'resolution': ''}, {'review': ''}]:
            with self.subTest(change=change):
                self.assertFalse(self.evaluate([receipt(**change)]))

    def test_untrusted_author_or_association_deny(self):
        for actor, association in [('attacker', 'OWNER'), ('frankxai', 'NONE')]:
            comment = receipt()
            comment['user']['login'] = actor
            comment['author_association'] = association
            self.assertFalse(self.evaluate([comment]))

    def test_jules_maker_with_frankx_eth_attestor_denies(self):
        comment = receipt(maker='jules', pr='110')
        comment['user']['login'] = 'frankx-eth'
        self.assertFalse(self.evaluate([comment]))

    def test_malformed_comment_and_empty_listing_deny(self):
        comment = receipt()
        comment['body'] = gate.MARKER + '{bad json'
        self.assertFalse(self.evaluate([comment]))
        self.assertFalse(self.evaluate([receipt()], []))

    def test_newer_failure_revokes_previous_passing_receipt(self):
        self.assertFalse(self.evaluate([receipt(), receipt(verdict='FAIL')]))
        self.assertFalse(self.evaluate([receipt(), receipt(blockingFindings=['unfixed'])]))



class EstateReviewerTests(unittest.TestCase):
    def evaluate(self, comments, files=FILES, check_runs=None):
        if check_runs is None:
            check_runs = [estate_run()]
        return gate.evaluate('frankxai/starlight-agent-config', 110, HEAD, files, comments,
                             None, check_runs)[0]

    def test_reviewer_receipt_accepted_on_low_risk_change(self):
        comment = estate_receipt(maker='codex', provider='claude-code')
        self.assertTrue(self.evaluate([comment]))

    def test_missing_or_failed_check_run_is_rejected(self):
        comment = estate_receipt(maker='codex', provider='claude-code')
        self.assertFalse(self.evaluate([comment], check_runs=[]))
        for conclusion in ['failure', 'action_required', 'neutral', 'cancelled']:
            with self.subTest(conclusion=conclusion):
                self.assertFalse(self.evaluate([comment], check_runs=[estate_run(conclusion=conclusion)]))
        for run in [estate_run(annotations=1), estate_run(findings=True),
                    estate_run(status='in_progress'), estate_run(name='Other Review'),
                    estate_run(slug='github-actions'), estate_run(sha='c' * 40)]:
            with self.subTest(run=run['name']):
                self.assertFalse(self.evaluate([comment], check_runs=[run]))

    def test_provider_in_a_panel_family_is_accepted_when_not_the_maker(self):
        # The estate reviewer's provider is always one of the models in its own
        # panel, so the old "not in the panel" clause made every estate receipt
        # impossible. A different family from the maker's is the real requirement.
        self.assertTrue(self.evaluate([estate_receipt(maker='codex', provider='claude-code')],
                                      check_runs=[estate_run(panel=CLAUDE_PANEL)]))
        self.assertTrue(self.evaluate([estate_receipt(maker='claude-code', provider='codex')],
                                      check_runs=[estate_run(panel=CODEX_PANEL)]))

    def test_provider_equal_to_the_maker_is_rejected(self):
        self.assertFalse(self.evaluate([estate_receipt(maker='codex', provider='codex')]))
        self.assertFalse(self.evaluate([estate_receipt(maker='codex', provider='codex')],
                                       check_runs=[estate_run(panel=CODEX_PANEL)]))
        self.assertFalse(self.evaluate([estate_receipt(maker='claude-code', provider='claude-code')],
                                       check_runs=[estate_run(panel=CLAUDE_PANEL)]))

    def test_high_risk_path_still_refused(self):
        path = 'tools/merge-review/merge_review_gate.py'
        files = [{'filename': path, 'status': 'modified'}]
        comment = estate_receipt(reviewedFiles=[path], maker='codex', provider='claude-code')
        # A green exact-head run does not open the estate path on a high-risk path.
        self.assertFalse(self.evaluate([comment], files, check_runs=[estate_run(panel=CLAUDE_PANEL)]))
        # The existing App receipt path for high risk is unchanged.
        self.assertTrue(self.evaluate([receipt(reviewedFiles=[path], provider='cto')], files))

    def test_annotated_or_finding_run_still_refused(self):
        comment = estate_receipt(maker='codex', provider='claude-code')
        self.assertFalse(self.evaluate([comment],
                                       check_runs=[estate_run(annotations=1, panel=CLAUDE_PANEL)]))
        self.assertFalse(self.evaluate([comment],
                                       check_runs=[estate_run(findings=True, panel=CLAUDE_PANEL)]))
        self.assertFalse(self.evaluate([comment], check_runs=[estate_run(panel=[])]))

    def test_edited_comment_is_rejected(self):
        comment = estate_receipt(maker='codex', provider='claude-code')
        comment['updated_at'] = '2026-10-13T07:05:00Z'
        self.assertFalse(self.evaluate([comment]))
        comment = estate_receipt(maker='codex', provider='claude-code')
        comment['last_edited_at'] = '2026-10-13T07:00:00Z'
        self.assertFalse(self.evaluate([comment]))
        comment = estate_receipt(maker='codex', provider='claude-code')
        comment['content_edit_count'] = 1
        self.assertFalse(self.evaluate([comment]))

    def test_newer_estate_comment_does_not_shadow_a_valid_receipt_on_high_risk(self):
        # Regression (found by the Codex independent review, 2026-11-29): the
        # edit-history scan used to stop at a newer estate comment even when
        # evaluate() excludes it, leaving an older valid receipt unannotated
        # and therefore rejected on high-risk paths.
        path = 'tools/merge-review/merge_review_gate.py'
        files = [{'filename': path, 'status': 'modified'}]
        cto = receipt(reviewedFiles=[path], provider='cto')
        for key in ['edit_history_checked', 'last_edited_at', 'content_edit_count']:
            cto.pop(key)
        cto['node_id'] = 'cto-node'
        newer_estate = estate_receipt(reviewedFiles=[path], maker='codex', provider='claude-code')
        newer_estate['node_id'] = 'estate-node'
        comments = [cto, newer_estate]  # oldest first; evaluate reads newest first

        def fake_lookup(node_id):
            assert node_id == 'cto-node'
            return {'lastEditedAt': None, 'userContentEdits': {'totalCount': 0}}

        gate.annotate_edit_history(comments, HEAD, estate_active=False, lookup=fake_lookup)
        # The estate comment is not a deciding candidate on a high-risk change,
        # so the scan must reach and annotate the older trusted receipt.
        self.assertTrue(cto.get('edit_history_checked') is True)
        self.assertTrue(gate.evaluate('frankxai/starlight-agent-config', 110, HEAD, files,
                                     comments, None, [])[0])
        # The same comments on a low-risk change with the estate path open:
        # the newer estate receipt is the deciding candidate and the scan stops there.
        low = receipt(reviewedFiles=['core/lib/format.js'])
        for key in ['edit_history_checked', 'last_edited_at', 'content_edit_count']:
            low.pop(key)
        low['node_id'] = 'low-node'
        newer_estate2 = estate_receipt(maker='codex', provider='claude-code')
        newer_estate2['node_id'] = 'estate-node2'
        comments2 = [low, newer_estate2]

        def fake_lookup2(node_id):
            assert node_id == 'estate-node2'
            return {'lastEditedAt': None, 'userContentEdits': {'totalCount': 0}}

        gate.annotate_edit_history(comments2, HEAD, estate_active=True, lookup=fake_lookup2)
        self.assertNotIn('edit_history_checked', low)

    def test_receipt_must_name_the_green_run(self):
        # The receipt binds to the exact green check-run: its reviewedFiles and
        # hashes now have a run to belong to.
        comment = estate_receipt(maker='codex', provider='claude-code')
        self.assertTrue(self.evaluate([comment]))
        for change in [{'reviewRunId': ESTATE_RUN_ID + 1}, {'reviewRunId': str(ESTATE_RUN_ID)},
                       {'reviewRunId': None}]:
            with self.subTest(change=change):
                self.assertFalse(self.evaluate([estate_receipt(maker='codex', provider='claude-code', **change)]))
        # A receipt that omits the run reference entirely fails closed.
        body = json.loads(estate_receipt(maker='codex', provider='claude-code')['body'][len(gate.MARKER):])
        del body['reviewRunId']
        comment = estate_receipt(maker='codex', provider='claude-code')
        comment['body'] = gate.MARKER + json.dumps(body)
        self.assertFalse(self.evaluate([comment]))
        # A green run whose GitHub check-run id cannot be read never opens the estate path.
        self.assertFalse(self.evaluate([estate_receipt(maker='codex', provider='claude-code')],
                                       check_runs=[estate_run(include_id=False)]))
        # Two green runs at the same head: the receipt names one of them.
        other = estate_run(run_id=ESTATE_RUN_ID + 7)
        self.assertTrue(self.evaluate([estate_receipt(maker='codex', provider='claude-code')],
                                      check_runs=[other, estate_run()]))


class PostingAppTests(unittest.TestCase):
    def evaluate(self, comments):
        return gate.evaluate('frankxai/starlight-agent-config', 110, HEAD, FILES, comments)[0]

    def test_allowlisted_apps_attest(self):
        for slug in ['cursor', 'chatgpt-codex-connector']:
            comment = receipt()
            comment['performed_via_github_app'] = {'slug': slug}
            with self.subTest(slug=slug):
                self.assertTrue(self.evaluate([comment]))

    def test_raw_token_receipt_is_rejected(self):
        for app in [None, {}, {'slug': None}, 'cursor']:
            comment = receipt()
            comment['performed_via_github_app'] = app
            with self.subTest(app=app):
                self.assertFalse(self.evaluate([comment]))
        comment = receipt()
        del comment['performed_via_github_app']
        self.assertFalse(self.evaluate([comment]))

    def test_other_apps_are_rejected(self):
        for slug in ['claude', 'google-labs-jules', 'github-actions', 'dependabot', 'cursor-evil']:
            comment = receipt()
            comment['performed_via_github_app'] = {'slug': slug}
            with self.subTest(slug=slug):
                self.assertFalse(self.evaluate([comment]))

    def test_raw_token_receipt_cannot_revoke_or_shadow(self):
        forged = receipt(verdict='FAIL')
        forged['id'] = 124
        forged['performed_via_github_app'] = None
        self.assertTrue(self.evaluate([receipt(), forged]))

    def test_edited_receipt_is_rejected(self):
        comment = receipt()
        comment['updated_at'] = '2026-10-13T07:05:00Z'
        self.assertFalse(self.evaluate([comment]))
        for key in ['created_at', 'updated_at']:
            comment = receipt()
            del comment[key]
            with self.subTest(missing=key):
                self.assertFalse(self.evaluate([comment]))


    def test_same_second_edit_is_rejected_via_edit_history(self):
        comment = receipt()
        comment['last_edited_at'] = '2026-10-13T07:00:00Z'
        self.assertFalse(self.evaluate([comment]))
        comment = receipt()
        comment['content_edit_count'] = 1
        self.assertFalse(self.evaluate([comment]))

    def test_unchecked_edit_history_fails_closed(self):
        for key in ['edit_history_checked', 'content_edit_count']:
            comment = receipt()
            del comment[key]
            with self.subTest(missing=key):
                self.assertFalse(self.evaluate([comment]))

    def test_edit_history_lookups_only_for_current_head_candidates(self):
        calls = []
        def lookup(node_id):
            calls.append(node_id)
            return {'lastEditedAt': None, 'userContentEdits': {'totalCount': 0}}
        noise = []
        for i in range(50):
            c = receipt()
            c['node_id'] = f'noise{i}'
            c['user'] = {'login': 'someone-else'}
            noise.append(c)
        stale = receipt(headSha='c' * 40)
        stale['node_id'] = 'stale'
        rawtoken = receipt()
        rawtoken['node_id'] = 'raw'
        rawtoken['performed_via_github_app'] = None
        good = receipt()
        good['node_id'] = 'good'
        for key in ['edit_history_checked', 'last_edited_at', 'content_edit_count']:
            good.pop(key)
        comments = [good, stale, rawtoken] + noise
        gate.annotate_edit_history(comments, HEAD, lookup=lookup)
        self.assertEqual(calls, ['good'])
        self.assertTrue(self.evaluate(comments))

    def test_edit_history_lookups_are_capped(self):
        calls = []
        def lookup(node_id):
            calls.append(node_id)
            return {'lastEditedAt': '2026-10-13T07:00:00Z', 'userContentEdits': {'totalCount': 2}}
        comments = []
        for i in range(20):
            c = receipt()
            c['node_id'] = f'r{i}'
            for key in ['edit_history_checked', 'last_edited_at', 'content_edit_count']:
                c.pop(key)
            comments.append(c)
        gate.annotate_edit_history(comments, HEAD, lookup=lookup)
        self.assertEqual(len(calls), gate.MAX_EDIT_LOOKUPS)
        self.assertFalse(self.evaluate(comments))

class WorkflowRunPrNumberTests(unittest.TestCase):
    def setUp(self):
        self.original = gate.api

    def tearDown(self):
        gate.api = self.original

    def test_same_repo_pr_uses_the_payload_without_an_api_call(self):
        gate.api = lambda *args, **kwargs: self.fail('no lookup expected')
        run = {'pull_requests': [{'number': 715}], 'head_sha': HEAD}
        self.assertEqual(gate.workflow_run_pr_number('o/r', run), 715)

    def test_fork_pr_is_found_by_head_commit_when_exactly_one_open_pr_matches(self):
        gate.api = lambda endpoint, *args, **kwargs: [
            {'number': 9, 'state': 'open', 'head': {'sha': HEAD}},
            {'number': 8, 'state': 'closed', 'head': {'sha': HEAD}},
            {'number': 7, 'state': 'open', 'head': {'sha': 'b' * 40}}]
        self.assertEqual(gate.workflow_run_pr_number('o/r', {'pull_requests': [], 'head_sha': HEAD}), 9)

    def test_ambiguous_or_missing_pr_is_not_evaluated(self):
        gate.api = lambda endpoint, *args, **kwargs: [
            {'number': 9, 'state': 'open', 'head': {'sha': HEAD}},
            {'number': 10, 'state': 'open', 'head': {'sha': HEAD}}]
        self.assertIsNone(gate.workflow_run_pr_number('o/r', {'pull_requests': [], 'head_sha': HEAD}))
        self.assertIsNone(gate.workflow_run_pr_number('o/r', {'pull_requests': []}))
        self.assertIsNone(gate.workflow_run_pr_number('o/r', {'pull_requests': [], 'head_sha': 'not-a-sha'}))


if __name__ == '__main__':
    unittest.main()
