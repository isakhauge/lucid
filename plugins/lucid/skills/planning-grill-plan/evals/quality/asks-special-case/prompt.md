---
tags: [quality]
max_turns: 15
allowed_tools: [Read, Glob, Grep, Write, Edit, Skill]
---
/lucid:planning question me on this plan. Goal: the members of a choir upload their sheet music to a shared folder on our website, so that nobody sends it by email. Scope: one upload button, PDF files of at most 20 MB, and a list of the files with their names; only members who are signed in see it. Approach: the server saves each file under the name that it has, all in one folder. The home of Missions is .lucid/missions in this folder.
