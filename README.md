# Control de Almacén

Herramienta local para gestionar inventario, movimientos y documentos de almacén.
Funciona desde un archivo HTML, sin instalación ni servidor.

- Inventario por ubicación y conteos físicos.
- Vales de entrada, salida y transferencia.
- Etiquetas con diseños personalizables.
- Importación y exportación de archivos Excel.
- Conciliación con Dynamics AX.

## Uso

[Descargar AbrirAlmacen.html](versiones/AbrirAlmacen.html) con **Download raw file** en GitHub y abrirlo en Edge.
La primera vez baja la aplicación y pide la frase; después abre sin internet y
[se actualiza sola](docs/18-llave-y-actualizaciones.md).
Los datos se conservan en el navegador; los respaldos se guardan en la carpeta elegida.

[Guía de uso](docs/10-instalacion-y-uso.md)

## Desarrollo

```bash
npm ci
npm test
npm run build
```

La compilación genera `dist/ControlAlmacen.html` y lo que se publica para las actualizaciones.
