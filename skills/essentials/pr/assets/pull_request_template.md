## Why

<One or two sentences: the problem or the goal. Link the issue.>

## What changes

<One short story for each case, in the end user's words: what they do, what
happened before, and what happens now.>

<One diagram with a Before and an After, labeled in plain words:
- a state diagram when the system waits for something outside it (a user
  action, a reply from a service or device, a webhook, a timer, a cancel);
  draw the bad events too: timeout, error, cancel, retry
- a call tree for control flow inside the code
- a flowchart for data flow and how components interact
- a table or a diff when no diagram fits>

### Technical notes

<Up to five bullets for reviewers: code names, internal terms, and edge
cases. Delete if redundant.>

## Before and after

<UI changes only: before-and-after screenshots side by side. A short
recording for user flows and animations, so the reviewer sees the flow end
to end.>

## Risk

<Only when a revert can't undo the change, or the change touches auth, data,
secrets, or production. One or two plain sentences: what breaks, and for whom.>

## After merge

<Manual steps in order. Delete if none.>
