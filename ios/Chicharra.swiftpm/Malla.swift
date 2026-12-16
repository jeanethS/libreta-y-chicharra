import Foundation

struct Malla {
    enum ErrorMalla: Error { case invalida, demasiadoGrande }
    private(set) var obj = "# Chicharra ARKit, metros, eje Y vertical\n"
    private(set) var cantidad = 0
    private(set) var caras = 0

    mutating func agregar(_ puntos: [SIMD3<Float>], _ indices: [Int]) throws {
        guard cantidad + puntos.count <= 220_000, caras + indices.count / 3 <= 400_000 else {
            throw ErrorMalla.demasiadoGrande
        }
        guard !indices.isEmpty, indices.count % 3 == 0, indices.allSatisfy(puntos.indices.contains),
              puntos.allSatisfy({ $0.x.isFinite && $0.y.isFinite && $0.z.isFinite }) else {
            throw ErrorMalla.invalida
        }
        for p in puntos { obj += "v \(p.x) \(p.y) \(p.z)\n" }
        for i in stride(from: 0, to: indices.count, by: 3) {
            let a = cantidad + 1
            obj += "f \(a + indices[i]) \(a + indices[i+1]) \(a + indices[i+2])\n"
        }
        cantidad += puntos.count
        caras += indices.count / 3
    }
}
