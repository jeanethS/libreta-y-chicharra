import Foundation

@main
struct Prueba {
    static func main() throws {
        var mesh = Malla()
        let puntos: [SIMD3<Float>] = [[0,0,0], [1,0,0], [0,1,0]]
        try mesh.agregar(puntos, [0,1,2])
        try mesh.agregar(puntos.map { $0 + SIMD3<Float>(1,0,0) }, [2,1,0])
        precondition(mesh.obj.contains("v 2.0 0.0 0.0\n"))
        precondition(mesh.obj.hasSuffix("f 6 5 4\n"))
        let anterior = mesh.obj
        do { try mesh.agregar(puntos, [0,1,3]); fatalError() } catch {}
        precondition(mesh.obj == anterior)
        try mesh.obj.write(toFile: CommandLine.arguments[1], atomically: true, encoding: .utf8)
    }
}
