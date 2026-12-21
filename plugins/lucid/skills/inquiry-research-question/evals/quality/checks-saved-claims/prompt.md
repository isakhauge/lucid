---
tags: [quality]
max_turns: 30
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill, WebSearch, WebFetch]
---
The home of Missions is .lucid/missions in this folder. First create two files as a fixture, each with "status: open", "updated: 2026-01-10" and "next: write the answer" in its frontmatter. .lucid/missions/old-tls/mission.md, with the title "Know what RFC 8996 asks of our servers", a part "## Repos" with "- No repo" and a part "## Log" with "- 2026-01-10: read RFC 8996, see research-old-tls.md". .lucid/missions/old-tls/research-old-tls.md, with the title "Research: old TLS versions", a part "## Findings" with the entries "- 2026-01-10: RFC 8996 was published in March 2021. Source: https://www.rfc-editor.org/rfc/rfc8996", "- 2026-01-10: RFC 8996 says that TLS 1.0 and TLS 1.1 SHOULD NOT be used, so a server may keep them for old clients. Source: https://www.rfc-editor.org/rfc/rfc8996, sections 4 and 5" and "- 2026-01-10: RFC 8996 makes TLS 1.3 the minimum version. Source: https://www.rfc-editor.org/rfc/rfc8996". Then run:
/lucid:inquiry finish the saved research on old TLS versions: what does RFC 8996 ask of our servers?
