import ImageIO
import SwiftUI

/// Downloads cover art and shrinks it before decoding; many covers are 3000 pixels wide.
actor ArtworkLoader {
    static let shared = ArtworkLoader()

    private let cache = NSCache<NSString, CGImage>()
    private var downloads: [String: Task<CGImage?, Never>] = [:]
    private let session: URLSession = {
        let configuration = URLSessionConfiguration.default
        configuration.urlCache = URLCache(memoryCapacity: 0, diskCapacity: 200_000_000)
        return URLSession(configuration: configuration)
    }()

    func image(for url: URL, pixels: Int) async -> CGImage? {
        let key = "\(pixels) \(url.absoluteString)"
        if let image = cache.object(forKey: key as NSString) { return image }
        if let download = downloads[key] { return await download.value }

        let download = Task { [session] () -> CGImage? in
            // Missing artwork isn't worth an alert; the view keeps its placeholder.
            guard let (data, _) = try? await session.data(from: url),
                let source = CGImageSourceCreateWithData(data as CFData, nil)
            else { return nil }
            return CGImageSourceCreateThumbnailAtIndex(
                source, 0,
                [
                    kCGImageSourceCreateThumbnailFromImageAlways: true,
                    kCGImageSourceCreateThumbnailWithTransform: true,
                    kCGImageSourceThumbnailMaxPixelSize: pixels,
                ] as CFDictionary)
        }
        downloads[key] = download
        let image = await download.value
        downloads[key] = nil
        if let image { cache.setObject(image, forKey: key as NSString) }
        return image
    }
}

struct ArtworkView: View {
    let url: URL?
    let size: CGFloat
    @State private var image: CGImage?
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        ZStack {
            Rectangle().fill(.quaternary)
            if let image {
                Image(decorative: image, scale: displayScale).resizable().scaledToFill()
            } else {
                Image(systemName: "waveform").foregroundStyle(.secondary)
            }
        }
        .frame(width: size, height: size)
        .clipShape(.rect(cornerRadius: size / 8))
        .accessibilityHidden(true)
        .task(id: url) {
            image = nil
            if let url { image = await ArtworkLoader.shared.image(for: url, pixels: Int(size * displayScale)) }
        }
    }
}
