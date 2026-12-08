// Name the first differing line so CI explains itself instead of only failing.
{
  const a = norm(actual).split('
');
  const g = norm(expected).split('
');
  let i = 0;
  while (i < Math.max(a.length, g.length) && a[i] === g[i]) i++;
  failures.push(
    `: out of date at line  - committed= generated=`,
  );
}
