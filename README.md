# UniExpress Puno

Prototipo académico del curso de Inteligencia Artificial de la Universidad Nacional del Altiplano de Puno. Simula pedidos de alimentos, materiales, impresiones y otros productos cerca del campus.

## Ejecutar la demostración

Descomprime el ZIP y abre `index.html` en Edge, Chrome o Firefox. Conserva las carpetas `assets` y `vendor`. También puedes servir la carpeta con `python -m http.server 8000` y abrir http://localhost:8000/.

1. Agrega un almuerzo de pollo del catálogo.
2. Selecciona el PDF de prueba de 20 páginas. El navegador cuenta las páginas. Deja un ejemplar en blanco y negro y agrega engrapado y fólder manila. El trabajo cuesta S/ 2.70.
3. Abre el carrito. El subtotal es S/ 16.70 y el reparto es S/ 2.00. Elige un punto y confirma el total de S/ 18.70.
4. Avanza por los estados de seguimiento. El último pedido se guarda en el navegador. El PDF se lee localmente y no se guarda en el pedido.

El PDF-LIB 1.17.1 incluido en `vendor` permite contar páginas. Su licencia MIT está junto al archivo. Las fotografías del catálogo son referenciales.

## Publicación

El sitio funciona en GitHub Pages desde la raíz de la rama main y no requiere compilación.
