# MacAntPod

A native podcast app for macOS 26 and later, inspired by AntennaPod's workflow. No account, ads or tracking.
It is an independent project, not affiliated with AntennaPod.

Early development: you can add podcasts by feed address and stream episodes. See [the PRD](docs/PRD.md) for what comes next.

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

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[Apache 2.0](LICENSE)
