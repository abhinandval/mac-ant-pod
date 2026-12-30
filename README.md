# MacAntPod

A native podcast app for macOS 26 and later, inspired by AntennaPod's workflow. No account, ads or tracking.
It is an independent project, not affiliated with AntennaPod.

Early development: you can find podcasts or import them as OPML, sort new episodes from the Inbox into a queue, stream them or download them for offline listening, keep favorites, and look back through what you've heard. See [the PRD](docs/PRD.md) for what comes next.

## Build

With Xcode 27.3 and [mise](https://mise.jdx.dev) installed:

```sh
mise trust
mise install
mise run start
```

Or open `MacAntPod.xcodeproj` in Xcode and run the `MacAntPod` scheme.

- `MacAntPod/`: the app (SwiftUI, playback)
- `Packages/PodcastCore/`: feeds, storage and rules, with no UI. Test with `mise run test`.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| ⌘1 to ⌘6 | Inbox, Queue, All Episodes, Favorites, History, Downloads |
| ⌘Return | Add to Queue |
| ⇧⌘Return | Play Next |
| Delete | Remove from the Inbox, Queue or Favorites (⌘Z to undo); cancel or remove in Downloads |
| ⌘D | Download, pause, resume or try again |
| ⇧⌘U | Mark as Played or Unplayed |
| ⇧⌘F | Add to or remove from Favorites |
| Return, Space | Play the selected episode, play or pause |
| ⇧⌘←, ⇧⌘→ | Skip back 15 seconds, forward 30 |
| ⌘N, ⌘R | Add Podcast, Refresh All |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[Apache 2.0](LICENSE)
