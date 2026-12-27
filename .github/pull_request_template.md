## Summary

<!-- What changed, in one or two sentences. Link the issue. -->

## Type of change

- [ ] Bug fix (note the app-wide pattern audited, not just one screen)
- [ ] UI/UX polish
- [ ] Docs / repo hygiene
- [ ] Build / CI
- [ ] Feature (requires prior issue approval; feature freeze applies)

## Records and privacy checklist

- [ ] No real student data, backups, exports, or screenshots with real records
- [ ] No secrets, keystores, passwords, or tokens
- [ ] Still zero Android permissions, no INTERNET/account/sync added
- [ ] Excel still matches app records exactly; no hidden overrides
- [ ] Backup/restore and migration impact considered (old backups still restore)
- [ ] Dummy/test seed absent from the packaged asset

## Verification

- [ ] `cd qa && npm install && npm test && npm run final` passes
- [ ] `bash build.sh` unsigned build succeeds; badging shows zero permissions
- [ ] CHANGELOG.md updated under Unreleased (user-visible changes)

Headless-verified:

<!-- Commands and results. -->

Still needs real-phone check:

<!-- Touch, share intents, backup folder, process death, large font,
     install-over — or "none" with a reason. Do not claim device
     verification that did not happen. -->
