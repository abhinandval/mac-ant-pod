// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "PodcastCore",
    platforms: [.macOS(.v26)],
    products: [.library(name: "PodcastCore", targets: ["PodcastCore"])],
    dependencies: [
        .package(url: "https://github.com/groue/GRDB.swift", from: "7.12.1")
    ],
    targets: [
        .target(name: "PodcastCore", dependencies: [.product(name: "GRDB", package: "GRDB.swift")]),
        .testTarget(name: "PodcastCoreTests", dependencies: ["PodcastCore"]),
    ],
    swiftLanguageModes: [.v6]
)
