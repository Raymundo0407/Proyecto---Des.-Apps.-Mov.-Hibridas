/* =========================================
   FILTRO ACTUAL
========================================= */

let filtroActual = "todos";

/* =========================================
   CARGAR PEDIDOS
========================================= */

async function cargarPedidos(){

    const respuesta =
    await fetch(
        "./API/obtener_pedidos.php?t="
        +
        Date.now()
    );

    const pedidos =
    await respuesta.json();

    const contenedor =
    document.getElementById(
        "ordersGrid"
    );

    contenedor.innerHTML = "";

    const usuario_id =
    localStorage.getItem(
        "usuario_id"
    );

    /* =========================================
       FILTRAR USUARIO
    ========================================== */

    const pedidosUsuario =
    pedidos.filter(pedido=>{

        return pedido.usuario_id ==
        usuario_id;

    });

    /* =========================================
       SIN PEDIDOS
    ========================================== */

    if(
        pedidosUsuario.length===0
    ){

        contenedor.innerHTML = `

        <div class="empty-orders">

            <h2>

                No tienes pedidos

            </h2>

            <p>

                Cuando realices un pedido
                aparecerá aquí

            </p>

        </div>

        `;

        return;

    }

    /* =========================================
       RECORRER PEDIDOS
    ========================================== */

    pedidosUsuario.forEach(pedido=>{

        /* =========================================
           PRODUCTOS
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

        /* CANCELAR */

        if(
            pedido.estado ===
            "pendiente"
        ){

            botones += `

            <button
            class="cancel-btn"
            onclick="cambiarEstado(
                ${pedido.id},
                'cancelado'
            )">

                ❌ Cancelar pedido

            </button>

            `;

        }

        /* RECIBIR */

        if(
            pedido.estado ===
            "listo"
        ){

            botones += `

            <button
            class="btn-recibir-pedido"
            onclick="completarPedido(
                ${pedido.id}
            )">

                <span>

                    ✅

                </span>

                Recibir pedido

            </button>

            `;

        }

        /* =========================================
           ALERTAS
        ========================================== */

        let alerta = "";

        /* LISTO */

        if(
            pedido.estado ===
            "listo"
        ){

            alerta = `

            <div
            class="
            order-alert
            alert-ready
            ">

                🍔 TU PEDIDO ESTÁ LISTO

            </div>

            `;

        }

        /* PENDIENTE */

        if(
            pedido.estado ===
            "pendiente"
        ){

            alerta = `

            <div
            class="
            order-alert
            alert-pending
            ">

                ⏳ PREPARANDO PEDIDO

            </div>

            `;

        }

        /* CANCELADO */

        if(
            pedido.estado ===
            "cancelado"
        ){

            alerta = `

            <div
            class="
            order-alert
            alert-cancel
            ">

                ❌ PEDIDO CANCELADO

            </div>

            `;

        }

        /* COMPLETADO */

        if(
            pedido.estado ===
            "completado"
        ){

            alerta = `

            <div
            class="
            order-alert
            alert-complete
            ">

                ✅ PEDIDO COMPLETADO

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

                ${alerta}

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

    /* =========================================
       MANTENER FILTRO
    ========================================== */

    aplicarFiltro();

}

/* =========================================
   FILTRAR PEDIDOS
========================================= */

function filtrarPedidos(
    estado,
    event
){

    filtroActual = estado;

    /* BOTONES */

    const botones =
    document.querySelectorAll(
        ".filter-btn"
    );

    botones.forEach(btn=>{

        btn.classList.remove(
            "active-filter"
        );

    });

    event.target.classList.add(
        "active-filter"
    );

    aplicarFiltro();

}

/* =========================================
   APLICAR FILTRO
========================================= */

function aplicarFiltro(){

    const cards =
    document.querySelectorAll(
        ".order-card"
    );

    cards.forEach(card=>{

        const estadoPedido =
        card.getAttribute(
            "data-estado"
        );

        /* TODOS */

        if(
            filtroActual ===
            "todos"
        ){

            card.style.display =
            "block";

            return;

        }

        /* FILTRAR */

        if(
            estadoPedido ===
            filtroActual
        ){

            card.style.display =
            "block";

        }else{

            card.style.display =
            "none";

        }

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
   COMPLETAR PEDIDO
========================================= */

async function completarPedido(
    pedido_id
){

    const confirmar =
    confirm(
        "¿Ya recibiste tu pedido?"
    );

    if(!confirmar){

        return;

    }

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
                estado:"completado"

            })

        }

    );

    /* MENSAJE */

    alert(
        "✅ Pedido recibido correctamente"
    );

    cargarPedidos();

}

/* =========================================
   VOLVER
========================================= */

function goBack(){

    window.location.href =
    "interfazalumno.html";

}

/* =========================================
   INICIO
========================================= */

cargarPedidos();

/* =========================================
   AUTO ACTUALIZAR
========================================= */

setInterval(()=>{

    cargarPedidos();

},5000);