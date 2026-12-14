## Summary
Describe what this Pull Request changes and why.

## Related Issue
Closes #(issue number, if applicable)

## Platform Impact
- [ ] Web / PWA (Vercel)
- [ ] Desktop App (Electron)
- [ ] Android App (Capacitor)
- [ ] Documentation / Tests

## Verification Checklist
- [ ] Ran `npm run build` cleanly
- [ ] Ran `npm run build:native` cleanly
- [ ] Ran `node --check electron/main.cjs` and `node --check electron/preload.cjs` (if `electron/` was edited)
- [ ] Verified no external CDNs, `Math.random()` IDs, or unsafe HTML injection were introduced
- [ ] Tested responsive layout on desktop and mobile viewports (for UI changes)
