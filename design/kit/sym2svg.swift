// Exports SF Symbols as SVG outlines for design mockups only; the app itself uses real SF Symbols.
// Drawing an NSImage would rasterize the symbol, so this reads the CGPath of CoreUI's private vector glyph instead.
// Usage: swift sym2svg.swift <output folder> <point size> <symbol name>...
import AppKit

let arguments = CommandLine.arguments
guard arguments.count >= 4, let pointSize = Double(arguments[2]) else {
    FileHandle.standardError.write(Data("Usage: swift sym2svg.swift <folder> <point size> <symbol>...\n".utf8))
    exit(1)
}
let outputFolder = URL(fileURLWithPath: arguments[1])

func outline(of name: String) -> CGPath? {
    guard
        let image = NSImage(systemSymbolName: name, accessibilityDescription: nil)?
            .withSymbolConfiguration(.init(pointSize: pointSize, weight: .regular)),
        let representation = image.representations.first,
        let glyph = representation.value(forKey: "vectorGlyph") as AnyObject?,
        let sized = glyph.perform(NSSelectorFromString("copyWithPointSize:"), with: NSNumber(value: pointSize))?
            .takeRetainedValue(),
        let path = sized.perform(NSSelectorFromString("CGPath"))?.takeUnretainedValue()
    else { return nil }
    // CoreUI returns a CGPath here; the check keeps an unexpected type from crashing the export.
    guard CFGetTypeID(path) == CGPath.typeID else { return nil }
    return unsafeDowncast(path, to: CGPath.self)
}

func svg(for path: CGPath) -> String {
    let bounds = path.boundingBoxOfPath
    func point(_ p: CGPoint) -> String { String(format: "%.2f %.2f", p.x - bounds.minX, p.y - bounds.minY) }
    var data = ""
    path.applyWithBlock { element in
        let points = element.pointee.points
        switch element.pointee.type {
        case .moveToPoint: data += "M" + point(points[0])
        case .addLineToPoint: data += "L" + point(points[0])
        case .addQuadCurveToPoint: data += "Q" + point(points[0]) + " " + point(points[1])
        case .addCurveToPoint: data += "C" + point(points[0]) + " " + point(points[1]) + " " + point(points[2])
        case .closeSubpath: data += "Z"
        @unknown default: break
        }
    }
    let size = String(
        format: "width=\"%.2f\" height=\"%.2f\" viewBox=\"0 0 %.2f %.2f\"", bounds.width, bounds.height, bounds.width,
        bounds.height)
    return
        "<svg xmlns=\"http://www.w3.org/2000/svg\" \(size)><path d=\"\(data)\" fill-rule=\"evenodd\" fill=\"#000\"/></svg>\n"
}

var failed = false
for name in arguments.dropFirst(3) {
    guard let path = outline(of: name) else {
        FileHandle.standardError.write(Data("No vector outline for \(name)\n".utf8))
        failed = true
        continue
    }
    do {
        try svg(for: path).write(
            to: outputFolder.appendingPathComponent("\(name).svg"), atomically: true, encoding: .utf8)
    } catch {
        FileHandle.standardError.write(Data("Couldn't write \(name): \(error.localizedDescription)\n".utf8))
        failed = true
    }
}
exit(failed ? 1 : 0)
