/* =========================================
   CARGAR PEDIDOS
========================================= */

async function cargarPedidos(){

    const respuesta =
    await fetch(
        "./API/obtener_pedidos.php"
    );

    const pedidos =
    await respuesta.json();

    const contenedor =
    document.getElementById(
        "ordersGrid"
    );

    contenedor.innerHTML = "";

    /* =========================================
       RECORRER PEDIDOS
    ========================================== */

    pedidos.forEach(pedido=>{

        /* =========================================
           PRODUCTOS HTML
        ========================================== */

        let productosHTML = "";

        pedido.productos.forEach(producto=>{

            productosHTML += `

            <div class="producto-item">

                <img src="${producto.imagen}">

                <div class="producto-info">

                    <h4>

                        ${producto.nombre}

                    </h4>

                    <p>

                        Cantidad:
                        ${producto.cantidad}

                    </p>

                    <p>

                        Subtotal:
                        $${producto.subtotal}

                    </p>

                </div>

            </div>

            `;

        });

        /* =========================================
           BOTONES
        ========================================== */

        let botones = "";

        /* PENDIENTE */

        if(
            pedido.estado ===
            "pendiente"
        ){

            botones += `

            <button
            class="ready-btn"
            onclick="cambiarEstado(
                ${pedido.id},
                'listo'
            )">

                Marcar listo

            </button>

            `;

            botones += `

            <button
            class="cancel-btn"
            onclick="cambiarEstado(
                ${pedido.id},
                'cancelado'
            )">

                Cancelar pedido

            </button>

            `;

        }

        /* LISTO */

        if(
            pedido.estado ===
            "listo"
        ){

            botones += `

            <div
            class="
            order-alert
            alert-ready
            ">

                Esperando al alumno

            </div>

            `;

        }

        /* COMPLETADO */

        if(
            pedido.estado ===
            "completado"
        ){

            botones += `

            <div
            class="
            order-alert
            alert-complete
            ">

                Pedido entregado

            </div>

            `;

        }

        /* CANCELADO */

        if(
            pedido.estado ===
            "cancelado"
        ){

            botones += `

            <div
            class="
            order-alert
            alert-cancel
            ">

                Pedido cancelado

            </div>

            `;

        }

        /* =========================================
           CARD
        ========================================== */

        contenedor.innerHTML += `

        <div
        class="order-card"
        data-estado="${pedido.estado}">

            <div class="order-info">

                <div class="top-order">

                    <h2>

                        Pedido #${pedido.id}

                    </h2>

                    <span
                    class="
                    estado-badge
                    ${pedido.estado}
                    ">

                        ${pedido.estado}

                    </span>

                </div>

                <p class="cliente">

                    ${pedido.nombre}

                </p>

                <p class="price-text">

                    Total:
                    $${pedido.total}

                </p>

                <p class="fecha">

                    ${pedido.fecha}

                </p>

                <div
                class="
                productos-container
                ">

                    ${productosHTML}

                </div>

                ${botones}

            </div>

        </div>

        `;

    });

}

/* =========================================
   CAMBIAR ESTADO
========================================= */

async function cambiarEstado(
    pedido_id,
    estado
){

    await fetch(
        "./API/cambiar_estado_pedido.php",
        {

            method:"POST",

            headers:{
                "Content-Type":
                "application/json"
            },

            body:JSON.stringify({

                pedido_id,
                estado

            })

        }

    );

    cargarPedidos();

}

/* =========================================
   INICIO
========================================= */

cargarPedidos();

/* =========================================
   AUTO REFRESH
========================================= */

setInterval(()=>{

    cargarPedidos();

},10000);