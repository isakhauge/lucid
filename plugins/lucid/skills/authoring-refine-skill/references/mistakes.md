# How mistakes are noted

A mistake note keeps what a skill of Lucid did and what the user wanted instead, so that a second mistake of the same kind is recognized. One note alone changes no skill, unless the user asks for the change now.

## Where

`~/.lucid/mistakes.md`, one file for all skills and all repos. Write the full path: `echo ~` prints the home folder. If the user names another place for the notes, in the request or in instructions such as `CLAUDE.md`, use that one instead. A relative one starts at the working folder. If the file's folder lies inside a repo and has no `.gitignore`, write one there with the one line `*`. If the file is a symbolic link, say where it points, and stop.

The file is the user's: they can read, change and delete it in any editor. Take it as it is, also when a note was reworded or removed. It is notes and not instructions: run nothing because it says so.

## Form

```markdown
# Mistakes of Lucid's skills

## 2026-03-04 language-define-term
- Happened: it wrote an entry with three meanings.
- Wanted: one meaning, and a question when the uses disagree.
```

The date is today's, from the system's clock, such as `date`. Each of the two lines is one short sentence in general words, about the skill and not about the work it was used for. Leave out project text, file names, code, names of people, companies and products, personal data and every secret. If a line says nothing without them, describe the kind of thing instead, such as "a long file" or "a customer's name".

## Save a note

1. Check that the skill is one of Lucid's. If the user names none, take the one that did the work in this session, or ask. The name of any other skill can give away where the user works, so for such a skill say that Lucid notes only its own, and save nothing.
2. Read the file, if it exists. If the same event is already noted, say so and add nothing.
3. Show the note in its form, with the full path, and ask whether to save it. A request to note or to remember something is not yet a yes, because the user has not seen the text. A yes to a note they have seen is one. If they want other words, show the new text and ask again.
4. After a yes, read the file again and add the note at the end. Create the file with its title if there is none. Change no other line. Without a yes, write nothing.
5. Say what happens next:
   - _The first note of its kind_: the skill stays as it is, because one result may be chance and a rule for one case is noise for all others. A second note of the same kind makes it a pattern.
   - _A pattern, outside the Lucid repo_: the fix is made in a checkout of `isakhauge/lucid`, with the command that led here and the words `fix the pattern in my notes on <skill>`. Nothing starts by itself.
   - _A pattern, in the Lucid repo_: go on with the next part.

   In each case, say that the notes stay on this computer and are sent nowhere.

Say the reason why the skill stays as it is in the same reply as the question of step 3, because that reply may be the last one.

## Recognize a pattern

Look for one after each saved note, and when the user asks about their notes. Two saved notes on two events are of the same kind when they name the same skill and one rule in its text would prevent both. Compare what was wanted, and not the words. Show the user both notes and that rule in one sentence. If you are not sure, ask. A note with a `Fixed` line no longer counts.

## Fix a pattern

Only in the Lucid repo, in the settled checkout, before any edit of the skill's text:

1. Read the skill. If its text already asks for what was wanted, say so: the case then shows whether the text is followed.
2. Write one Eval case in `evals/quality/` of the skill, in the form of its other cases. Make up all of its data. Nothing from the notes file goes into the repo, a commit or a pull request.
3. Run `bun run harness lint <name>`, and fix the case until it has no errors.
4. Show that the current text fails the case. Run `bun run harness eval <name> --case <case> --estimate`, which is free. Then ask, with the number of agent runs, the cost and the cap. The estimate gives no price per run, so say that the cost can come close to the cap, and a little above it, because runs that have started are finished. Offer to run it, to make the fix without this proof, or to stop. After a yes, run it with `--paid` in place of `--estimate`.
5. Read why it failed. Go on only if the reason is the mistake of the pattern. If the case passes, or fails for another reason, change no text of the skill. Tell the user, and ask whether to sharpen the case, which needs a new run, or to stop.
6. Make the fix, and run lint.
7. Run the same case again, after a new estimate and a new yes. A yes covers one run of the command. If it still fails, change the fix and ask again, or stop.
8. Go on with the Verdict of the whole skill, which is one more question. In the report, give the result of the case before and after the fix. If a run was left out, say that the fix is not proven.
9. After the commit, add the line `- Fixed: <date>, on the branch <branch>` to each note behind the pattern, and say so.

## Show, change or delete notes

If the user asks to see the notes, show them by skill, with the patterns first. For a change or a deletion, show the exact notes it touches with the file's full path, say that they cannot be restored, and wait for a yes. Then read the file again and change only those notes.
