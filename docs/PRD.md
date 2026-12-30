# PRD: MacAntPod, a native Mac podcast app inspired by AntennaPod

Status: approved 2026-12-24. Phases 1 to 5 are built; phase 6, cleanup, is next.

## 1. Problem

People who follow many podcasts have to keep deciding what to hear, what to skip, and what to keep on disk. AntennaPod solves this on Android with a clear flow: new episodes arrive in an Inbox, chosen ones go to a Queue, and downloads clean up after themselves.

AntennaPod's docs say it won't come to Windows, iOS or the Linux desktop. For macOS they point to gPodder, Podverse and Poddr. We have chosen not to evaluate those three, so "no good Mac equivalent exists" remains an assumption.

**Goal:** bring that flow to the Mac as an open-source app that feels native, with no account, ads or tracking.

## 2. Users

- **Primary:** listens at a Mac while working, follows roughly 10-100 shows, and wants control over what is kept.
- **Secondary:** AntennaPod users who want the same habits on their Mac, starting from an OPML export.

## 3. Episode lifecycle (the core)

Four independent facts per episode: in Inbox or not, queue position, download state, and played state with position.

1. A refresh finds a new episode. The podcast's setting sends it to the Inbox (default), to the Queue, or nowhere.
2. From the Inbox, the user can queue it (stream later), download it (also queues it), or dismiss it. Dismissed episodes stay unplayed in the podcast's list.
3. With auto-download on, a new episode passes through the Inbox, downloads, and then moves to the Queue. If the download fails, it stays in the Inbox with an error.
4. The Queue plays in order. New items go to the back, the front, or after the current episode.
5. When playback finishes, the episode is marked played and leaves the Queue. "Delete after playing" then removes the file.
6. Auto-download stops at an episode limit (default 50). Cleanup may free space first, but never removes favorites or queued episodes.

Rules to keep:
- Marking an episode played by hand does not delete its file.
- Subscribing to a show does not put its back catalogue in the Inbox, nor do old episodes that a feed adds later.
- Marking an episode played by hand also takes it out of the Inbox and the Queue.
- History holds every episode the listener has heard, even partly, most recent first. Marking an episode played by hand doesn't add it.
- Playing an episode that isn't queued puts it at the front of the Queue.
- After the last episode in the Queue, playback stops, even if earlier ones remain.
- The next and previous media keys skip forward and back within the episode, not to another one.
- "Delete after playing" is off until the user turns it on.

## 4. Version 1 scope

**Must have**
- Add podcasts by search (Apple Podcasts directory), feed URL, or OPML import; export OPML.
- Inbox, Queue, Subscriptions, Episodes (all, favorites, history) and Downloads screens.
- Queue: drag to reorder, sort, lock.
- Stream and download, with pause, resume and retry.
- Playback: speed, skip forward/back, chapters, sleep timer, resume position, short rewind after a pause.
- Per-podcast settings: new-episode action, auto-download, speed, skip intro/outro, keep updated.
- Scheduled refresh (default every 12 hours) and manual refresh.
- Show notes with links and clickable timestamps.

**Mac-specific, must have**
- Sidebar window, full menu bar commands, and keyboard control of every triage action.
- Menu bar mini player; playback continues when the window is closed.
- Media keys, Now Playing in Control Center, and AirPlay.
- VoiceOver labels and full keyboard navigation.

**Should have:** episode filters by keyword and length, notifications, smart shuffle, tags, transcripts.

**Later:** sync through gpodder.net or Nextcloud (v2), private feeds (sooner if the effort is low), skip silence, statistics, Podcast Index search, widgets, Shortcuts, video, multiple queues.

**Not planned:** hosting our own sync server, accounts, recommendations, an iOS app.

## 5. Quality requirements

- Works offline for anything already downloaded.
- A crash or force quit loses at most 10 seconds of playback position.
- Stays responsive with 200 podcasts and 50,000 episodes.
- Opens to a usable Inbox within 2 seconds at that size.
- Works in a window as small as 500 × 400 points and at every display density, so it can take half of a 13-inch screen set to Larger Text.
- One broken feed never blocks the others; its error is visible on that podcast.
- No analytics. Network traffic goes only to feeds, media hosts, and the search directory.

## 6. Technical direction

- Swift and SwiftUI, with AppKit where SwiftUI falls short; macOS 26 and later.
- Native throughout: Apple frameworks, standard system controls, SF Symbols and system materials. Follow Apple's Human Interface Guidelines as closely as possible, and note the reason for any exception. No web views or cross-platform UI toolkits.
- AVFoundation for playback, URLSession for downloads, MediaPlayer for media keys.
- Local SQLite storage through GRDB. In a test with 200 podcasts and 50,000 episodes, GRDB and SwiftData both met the targets, but GRDB opened the Inbox in 4 ms against 24 ms and saved 100 positions in 1 ms against 55 ms.
- Lifecycle rules live in a UI-free module with their own tests.
- Prepared for sync: stable episode identity (feed URL plus GUID, with a fallback) and a timestamped log of subscription and play changes.
- Sandboxed from the start, so the App Store stays possible.
- Released as a notarized download on GitHub, then Homebrew.
- Written independently: AntennaPod is GPL-3.0, so we copy no code or artwork, which lets this app use Apache 2.0.

## 7. Phases

Each phase ends with a usable app and merges to `main` on its own. Phases with no dependency between them can run in parallel.

1. **Listen (built):** add a feed, list episodes, stream, resume position, media keys.
2. **Triage (built):** Inbox, Queue, played state, keyboard shortcuts, OPML, podcast search, show notes.
3. **Interface design (built):** a UI kit (tokens, components and their states, patterns) and the screen designs, in `design/`, with the built screens reviewed against it and Apple's guidelines. Later phases build their screens from the kit.
4. **Episode views (built):** All Episodes, Favorites and History.
5. **Downloads (built):** download, pause, resume, retry and delete; a Downloads view; offline playback. Downloading also queues the episode.
6. **Cleanup:** "Delete after playing" (off by default), the episode limit, and cleanup that never removes favorites or queued episodes. Needs 4 and 5.
7. **Scheduled refresh:** a Settings window, refresh every 12 hours, and catching up on launch and wake.
8. **Podcast screen and settings:** the podcast header with its actions and feed error (kit screens 2.18, 2.19 and 5.14), and per-podcast settings: new-episode action, speed, skip intro and outro, keep updated, and where new queue items go. Needs 7.
9. **Auto-download:** new episodes pass through the Inbox, download, then join the Queue. A failed download stays in the Inbox with its error. Then the private-feed effort check. Needs 5, 6 and 8.
10. **Listening tools:** chapters and a sleep timer.
11. **Menu bar mini player.**
12. **Remaining kit screens:** what the kit draws and the app still lacks: episode counts under the window title, the Inbox grouped by day, the Subscriptions grid, episode counts per podcast in the sidebar, Manual Order in the Queue's sort menu, import progress with a Stop button, and an import summary only when something needs attention. Then compare every kit screen with the app, so that nothing is missed.
13. **Accessibility and final checks:** VoiceOver and keyboard review of every screen, the hover and pressed looks of controls against the kit, and playback through a real AirPlay device.
14. **Release:** GitHub repository with working CI, a notarized beta, then Homebrew. Adds the app icon.

## 8. Success measures

- You use it as your only Mac podcast app for two weeks without falling back.
- An AntennaPod OPML export imports with every reachable feed working.
- A 20-episode Inbox can be cleared using only the keyboard.
- No lost queue, position or favorite reported during the beta.

## 9. Risks

- Feeds vary widely: missing GUIDs, changed URLs, bad dates. Build a set of awkward sample feeds early.
- Dynamically inserted ads can shift saved positions between streams; downloads avoid this.
- Refresh runs only while the app is running and the Mac is awake; catch up on launch and wake.
- Scope creep toward full AntennaPod parity. The "Later" list is the guard.

## 10. Decisions

1. **License (decided):** Apache 2.0, which is possible as long as we copy no AntennaPod code or artwork. If we ever reuse any, the app switches to GPL-3.0.
2. **Name (decided):** MacAntPod.
3. **Private feeds (decided):** deferred; v1 targets public feeds only. Feeds with a token in the URL should load like any other feed, but v1 won't test or promise them. Username and password support gets an effort check after phase 9 (auto-download) and is added to v1 only if it is small.
4. **Existing Mac apps (decided):** no comparison. Apple Podcasts on the Mac is the design reference for layout and playback; AntennaPod is the reference for the episode workflow.
