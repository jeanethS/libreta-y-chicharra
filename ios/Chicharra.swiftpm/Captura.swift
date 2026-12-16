import AVFoundation
import ARKit
import SwiftUI
import UniformTypeIdentifiers
import Metal

struct Archivo: FileDocument {
    static let readableContentTypes = [UTType(filenameExtension: "obj") ?? .data]
    let datos: Data
    init(_ malla: Malla) { datos = Data(malla.obj.utf8) }
    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        datos = data
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: datos)
    }
}

extension Malla {
    mutating func capturar(_ ancla: ARMeshAnchor) throws {
        let vertices = ancla.geometry.vertices
        let caras = ancla.geometry.faces
        guard vertices.format == .float3, caras.indexCountPerPrimitive == 3,
              [2, 4].contains(caras.bytesPerIndex) else { throw ErrorMalla.invalida }
        // Cada ancla tiene su propio sistema de coordenadas.
        let puntos = (0..<vertices.count).map { i -> SIMD3<Float> in
            let p = vertices.buffer.contents().advanced(by: vertices.offset + i * vertices.stride)
                .assumingMemoryBound(to: Float.self)
            let mundo = ancla.transform * SIMD4<Float>(p[0], p[1], p[2], 1)
            return SIMD3(mundo.x, mundo.y, mundo.z)
        }
        let indices = (0..<(caras.count * 3)).map { i -> Int in
            let ptr = caras.buffer.contents().advanced(by: i * caras.bytesPerIndex)
            return caras.bytesPerIndex == 2 ? Int(ptr.load(as: UInt16.self)) : Int(ptr.load(as: UInt32.self))
        }
        try agregar(puntos, indices)
    }
}

struct Camara: UIViewRepresentable {
    let visor: ARSCNView
    func makeUIView(context: Context) -> ARSCNView { visor }
    func updateUIView(_ uiView: ARSCNView, context: Context) {}
    static func dismantleUIView(_ uiView: ARSCNView, coordinator: ()) { uiView.session.pause() }
}

@main
struct Chicharra: App {
    var body: some Scene { WindowGroup { Captura() } }
}

struct Captura: View {
    @Environment(\.scenePhase) private var fase
    @State private var visor = ARSCNView(frame: .zero)
    @State private var activo = false
    @State private var archivo: Archivo?
    @State private var guardar = false
    @State private var estado = "Despeja la mesa y evita personas. Solo se guarda la malla, sin fotografía."
    private let compatible = ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)

    var body: some View {
        VStack(spacing: 14) {
            Text("Escanear puesto").font(.largeTitle.bold())
            if compatible {
                Camara(visor: visor).clipShape(RoundedRectangle(cornerRadius: 18))
                Text(estado).accessibilityAddTraits(.updatesFrequently)
                if activo {
                    Button("Detener y revisar", action: revisar)
                    Button("Descartar") { limpiar() }
                } else {
                    if archivo != nil {
                        Button("Guardar OBJ en Archivos") { guardar = true }
                        Button("Descartar") { limpiar() }
                    } else {
                        Button("Iniciar LiDAR", action: iniciar)
                    }
                }
            } else {
                Text("Este dispositivo no admite reconstrucción de malla LiDAR.")
            }
        }
        .padding().buttonStyle(.borderedProminent).tint(.teal)
        .onChange(of: fase) { _, nueva in
            if nueva != .active && activo { limpiar() }
        }
        .fileExporter(isPresented: $guardar, document: archivo,
                      contentType: Archivo.readableContentTypes[0], defaultFilename: "puesto.obj") { result in
            switch result {
            case .success: estado = "OBJ guardado. En Plaza abre Escaneo LiDAR y elige el archivo."
            case .failure: estado = "No se pudo guardar. Vuelve a intentarlo."
            }
        }
    }

    private func iniciar() {
        guard compatible else { return }
        guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized else {
            AVCaptureDevice.requestAccess(for: .video) { permitido in
                DispatchQueue.main.async {
                    if permitido && fase == .active { iniciar() }
                    else { estado = "Permite la cámara en Ajustes y vuelve a iniciar." }
                }
            }
            return
        }
        let config = ARWorldTrackingConfiguration()
        config.sceneReconstruction = .mesh
        visor.debugOptions = [.showFeaturePoints]
        visor.session.run(config, options: [.resetTracking, .removeExistingAnchors])
        activo = true
        estado = "Rodea la mesa despacio. Los puntos indican rasgos visuales."
    }

    private func limpiar() {
        visor.session.pause()
        activo = false
        archivo = nil
        estado = "Sesión detenida. Inicia otra para volver a escanear."
    }

    private func revisar() {
        visor.session.pause()
        activo = false
        var malla = Malla()
        do {
            for case let ancla as ARMeshAnchor in visor.session.currentFrame?.anchors ?? [] {
                try malla.capturar(ancla)
            }
            guard malla.caras > 0 else { throw Malla.ErrorMalla.invalida }
            archivo = Archivo(malla)
            estado = "\(malla.cantidad) vértices · \(malla.caras) triángulos. El archivo incluye las superficies del entorno."
        } catch Malla.ErrorMalla.demasiadoGrande {
            estado = "Área demasiado grande. Repite el escaneo solo alrededor del puesto."
        } catch {
            estado = "Sin malla válida. Revisa los permisos y recorre la mesa más despacio."
        }
    }
}
