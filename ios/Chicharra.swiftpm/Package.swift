// swift-tools-version: 5.9
import PackageDescription
import AppleProductTypes

let package = Package(
    name: "Chicharra",
    platforms: [.iOS(.v17)],
    products: [
        .iOSApplication(
            name: "Chicharra",
            targets: ["Captura"],
            bundleIdentifier: "mx.chicharra.captura",
            displayVersion: "1.0",
            bundleVersion: "1",
            accentColor: .presetColor(.green),
            supportedDeviceFamilies: [.phone, .pad],
            supportedInterfaceOrientations: [.portrait, .landscapeLeft, .landscapeRight],
            capabilities: [.camera(purposeString: "Reconstruye la superficie del puesto con LiDAR. Guarda solo geometría local.")]
        )
    ],
    targets: [.executableTarget(name: "Captura", path: ".")]
)
