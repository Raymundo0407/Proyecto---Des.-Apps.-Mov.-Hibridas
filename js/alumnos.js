/* =========================================
   VARIABLES
========================================= */

let carrito = [];

let ultimoPedidoListo = null;

/* =========================================
   MENU
========================================= */

function toggleMenu(){

    document
    .getElementById(
        "navbarMenu"
    )
    .classList
    .toggle(
        "active"
    );

}

/* =========================================
   ABRIR CARRITO
========================================= */

function abrirCarrito(){

    document
    .getElementById(
        "cartSection"
    )
    .classList
    .add(
        "active"
    );

    document
    .getElementById(
        "cartOverlay"
    )
    .classList
    .add(
        "active"
    );

    mostrarCarrito();

}

/* =========================================
   CERRAR CARRITO
========================================= */

function cerrarCarrito(){

    document
    .getElementById(
        "cartSection"
    )
    .classList
    .remove(
        "active"
    );

    document
    .getElementById(
        "cartOverlay"
    )
    .classList
    .remove(
        "active"
    );

}

/* =========================================
   PERFIL
========================================= */

function abrirPerfil(){

    document
    .getElementById(
        "perfilModal"
    )
    .classList
    .add(
        "active"
    );

    document
    .getElementById(
        "perfilOverlay"
    )
    .classList
    .add(
        "active"
    );

}

function cerrarPerfil(){

    document
    .getElementById(
        "perfilModal"
    )
    .classList
    .remove(
        "active"
    );

    document
    .getElementById(
        "perfilOverlay"
    )
    .classList
    .remove(
        "active"
    );

}

/* =========================================
   LOAD
========================================= */

window.addEventListener(
    "DOMContentLoaded",
    ()=>{

        cargarProductos();

        actualizarEstadoTiempoReal();

        verificarPedidosListos();

        /* NOMBRE */

        const nombre =
        localStorage.getItem(
            "nombreUsuario"
        );

        document
        .querySelectorAll(
            ".userName"
        )
        .forEach(
            elemento=>{

                elemento.textContent =
                nombre;

            }
        );

        /* MATRICULA */

        const matricula =
        localStorage.getItem(
            "matriculaUsuario"
        );

        document
        .querySelectorAll(
            ".matriculaUsuario"
        )
        .forEach(
            elemento=>{

                elemento.textContent =
                matricula;

            }
        );

        /* UNIVERSIDAD */

        const universidad =
        localStorage.getItem(
            "universidadUsuario"
        );

        document
        .querySelectorAll(
            ".universidadUsuario"
        )
        .forEach(
            elemento=>{

                elemento.textContent =
                universidad;

            }
        );

        /* =========================================
           METODO PAGO
        ========================================= */

        const metodo =
        document.getElementById(
            "metodoPago"
        );

        const datos =
        document.getElementById(
            "datosTarjeta"
        );

        metodo.addEventListener(
            "change",
            ()=>{

                if(
                    metodo.value == "2"
                ){

                    datos.style.display =
                    "flex";

                }

                else{

                    datos.style.display =
                    "none";

                }

            }
        );

    }
);

/* =========================================
   LOGOUT
========================================= */

function logoutUser(){

    localStorage.clear();

    window.location.href =
    "./login.html";

}

/* =========================================
   CARGAR PRODUCTOS
========================================= */

async function cargarProductos(){

    try{

        const respuesta =
        await fetch(
            "./API/obtener_productos.php"
        );

        const productos =
        await respuesta.json();

        const grid =
        document.getElementById(
            "productsGrid"
        );

        grid.innerHTML = "";

        productos.forEach(producto=>{

            grid.innerHTML += `

            <div class="product-card">

                <div class="product-image">

                    <img
                    src="${producto.imagen}">

                    <div class="price-tag">

                        $${producto.precio}

                    </div>

                </div>

                <div class="product-info">

                    <h3>

                        ${producto.nombre}

                    </h3>

                    <p class="product-description">

                        ${producto.descripcion}

                    </p>

                    <span>

                        ${producto.categoria}

                    </span>

                    <button
                    class="add-cart-btn"
                    onclick='agregarAlCarrito(${JSON.stringify(producto)})'>

                        Agregar al carrito

                    </button>

                </div>

            </div>

            `;

        });

    }

    catch(error){

        console.log(error);

    }

}

/* =========================================
   MENSAJE
========================================= */

function mostrarMensaje(texto){

    const mensaje =
    document.getElementById(
        "mensajeTienda"
    );

    mensaje.innerHTML =
    texto;

    mensaje.style.display =
    "block";

    setTimeout(()=>{

        mensaje.style.display =
        "none";

    },2000);

}

/* =========================================
   AGREGAR AL CARRITO
========================================= */

async function agregarAlCarrito(producto){

    try{

        const respuesta =
        await fetch(
            "./estado_tienda.txt?t="
            +
            Date.now()
        );

        let estado =
        await respuesta.text();

        estado =
        estado.trim();

        if(
            estado ===
            "cerrado"
        ){

            mostrarMensaje(
                "❌ Cafetería cerrada"
            );

            return;

        }

    }

    catch(error){

        console.log(error);

    }

    const existe =
    carrito.find(
        item =>
        item.id == producto.id
    );

    if(existe){

        existe.cantidad += 1;

    }

    else{

        carrito.push({

            id:
            producto.id,

            nombre:
            producto.nombre,

            precio:
            parseFloat(
                producto.precio
            ),

            imagen:
            producto.imagen,

            cantidad:1

        });

    }

    mostrarMensaje(
        "✅ Producto agregado al carrito"
    );

    mostrarCarrito();

}

/* =========================================
   MOSTRAR CARRITO
========================================= */

function mostrarCarrito(){

    const container =
    document.getElementById(
        "cartContainer"
    );

    const total =
    document.getElementById(
        "totalCarrito"
    );

    container.innerHTML = "";

    let totalFinal = 0;

    carrito.forEach((producto,index)=>{

        const subtotal =
        producto.precio
        *
        producto.cantidad;

        totalFinal += subtotal;

        container.innerHTML += `

        <div class="cart-item">

            <img
            src="${producto.imagen}">

            <div class="cart-item-info">

                <h4>

                    ${producto.nombre}

                </h4>

                <p>

                    $${producto.precio}

                </p>

                <span class="cantidad-badge">

                    Cantidad:
                    ${producto.cantidad}

                </span>

            </div>

            <button
            onclick="eliminarProducto(${index})">

                ❌

            </button>

        </div>

        `;

    });

    total.textContent =
    "$" + totalFinal;

}

/* =========================================
   ELIMINAR PRODUCTO
========================================= */

function eliminarProducto(index){

    carrito.splice(index,1);

    mostrarCarrito();

}

/* =========================================
   VALIDAR LUHN
========================================= */

function validarTarjetaLuhn(numero){

    let suma = 0;

    let alternar = false;

    for(
        let i = numero.length - 1;
        i >= 0;
        i--
    ){

        let n =
        parseInt(
            numero.charAt(i)
        );

        if(alternar){

            n *= 2;

            if(n > 9){

                n -= 9;

            }

        }

        suma += n;

        alternar = !alternar;

    }

    return(
        suma % 10
    ) == 0;

}

/* =========================================
   CREAR PEDIDO
========================================= */

async function crearPedido(){

    /* CARRITO VACIO */

    if(
        carrito.length <= 0
    ){

        alert(
            "Tu carrito está vacío"
        );

        return;

    }

    /* USUARIO */

    const usuario_id =
    localStorage.getItem(
        "usuario_id"
    );

    /* METODO */

    const metodoPago =
    document.getElementById(
        "metodoPago"
    ).value;

    /* =========================================
       VALIDAR TARJETA
    ========================================= */

    if(metodoPago == "2"){

        const numero =
        document.getElementById(
            "numeroTarjeta"
        ).value;

        const nombre =
        document.getElementById(
            "nombreTarjeta"
        ).value;

        const fecha =
        document.getElementById(
            "fechaTarjeta"
        ).value;

        const cvv =
        document.getElementById(
            "cvvTarjeta"
        ).value;

        /* REGEX */

        const regexNumero =
        /^\d{16}$/;

        const regexNombre =
        /^[a-zA-ZÁÉÍÓÚáéíóúñÑ\s]+$/;

        const regexFecha =
        /^(0[1-9]|1[0-2])\/\d{2}$/;

        const regexCVV =
        /^\d{3}$/;

        /* NUMERO */

        if(
            !regexNumero.test(
                numero
            )
        ){

            alert(
                "Número de tarjeta inválido"
            );

            return;

        }

        /* LUHN */

        if(
            !validarTarjetaLuhn(
                numero
            )
        ){

            alert(
                "La tarjeta no es válida"
            );

            return;

        }

        /* NOMBRE */

        if(
            !regexNombre.test(
                nombre
            )
        ){

            alert(
                "Nombre inválido"
            );

            return;

        }

        /* FECHA */

        if(
            !regexFecha.test(
                fecha
            )
        ){

            alert(
                "Fecha inválida"
            );

            return;

        }

        /* CVV */

        if(
            !regexCVV.test(
                cvv
            )
        ){

            alert(
                "CVV inválido"
            );

            return;

        }

    }

    /* =========================================
       ENVIAR
    ========================================= */

    try{

        const respuesta =
        await fetch(
            "./API/crear_pedido.php",
            {

                method:"POST",

                headers:{
                    "Content-Type":
                    "application/json"
                },

                body:JSON.stringify({

                    usuario_id:
                    usuario_id,

                    productos:
                    carrito,

                    metodo_pago_id:
                    metodoPago

                })

            }
        );

        const texto =
        await respuesta.text();

        console.log(texto);

        const resultado =
        JSON.parse(texto);

        /* EXITO */

        if(resultado.success){

            mostrarMensaje(
                "✅ Pedido realizado correctamente"
            );

            carrito = [];

            mostrarCarrito();

            cerrarCarrito();

            /* LIMPIAR */

            document.getElementById(
                "numeroTarjeta"
            ).value = "";

            document.getElementById(
                "nombreTarjeta"
            ).value = "";

            document.getElementById(
                "fechaTarjeta"
            ).value = "";

            document.getElementById(
                "cvvTarjeta"
            ).value = "";

        }

        else{

            alert(
                resultado.message
            );

        }

    }

    catch(error){

        console.log(error);

        alert(
            "Error del servidor"
        );

    }

}

/* =========================================
   ESTADO TIEMPO REAL
========================================= */

async function actualizarEstadoTiempoReal(){

    try{

        const respuesta =
        await fetch(
            "./estado_tienda.txt?t="
            +
            Date.now()
        );

        let estado =
        await respuesta.text();

        estado =
        estado.trim();

        const banner =
        document.getElementById(
            "estadoBanner"
        );

        if(
            estado ===
            "cerrado"
        ){

            banner.style.display =
            "block";

        }

        else{

            banner.style.display =
            "none";

        }

    }

    catch(error){

        console.log(error);

    }

}

/* =========================================
   PEDIDOS LISTOS
========================================= */

async function verificarPedidosListos(){

    try{

        const usuario_id =
        localStorage.getItem(
            "usuario_id"
        );

        const respuesta =
        await fetch(
            "./API/obtener_pedidos.php?t="
            +
            Date.now()
        );

        const pedidos =
        await respuesta.json();

        const pedidoListo =
        pedidos.find(
            pedido =>

            pedido.usuario_id ==
            usuario_id

            &&

            pedido.estado ==
            "listo"
        );

        if(pedidoListo){

            if(
                ultimoPedidoListo
                !==
                pedidoListo.id
            ){

                ultimoPedidoListo =
                pedidoListo.id;

                const notificacion =
                document.getElementById(
                    "notificacionPedido"
                );

                notificacion.style.display =
                "block";

                /* AUDIO */

                const audio =
                document.getElementById(
                    "audioPedidoListo"
                );

                audio.play();

                setTimeout(()=>{

                    notificacion.style.display =
                    "none";

                },5000);

            }

        }

    }

    catch(error){

        console.log(error);

    }

}

/* =========================================
   INTERVALOS
========================================= */

setInterval(()=>{

    actualizarEstadoTiempoReal();

},1000);

setInterval(()=>{

    verificarPedidosListos();

},3000);
/* =========================================
   FORMATEAR FECHA
========================================= */

function formatearFecha(input){

    let valor =
    input.value.replace(
        /\D/g,
        ""
    );

    if(
        valor.length >= 3
    ){

        valor =
        valor.substring(0,2)
        +
        "/"
        +
        valor.substring(2,4);

    }

    input.value = valor;

}