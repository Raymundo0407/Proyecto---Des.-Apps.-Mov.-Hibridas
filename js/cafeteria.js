let estadoActual = "cerrado";

/* =========================================
   LOAD
========================================= */

window.onload = ()=>{

    /* =========================================
       USUARIO
    ========================================= */

    const nombreUsuario =
    localStorage.getItem(
        "nombreUsuario"
    );

    if(nombreUsuario){

        document.getElementById(
            "userName"
        ).textContent =
        nombreUsuario;

    }

    /* =========================================
       ESTADO LOCAL
    ========================================= */

    if(

        !localStorage.getItem(
            "cafeteriaEstado"
        )

    ){

        localStorage.setItem(
            "cafeteriaEstado",
            "cerrado"
        );

    }

    cargarProductos();

    cargarEstado();

}

/* =========================================
   CARGAR ESTADO
========================================= */

async function cargarEstado(){

    try{

        const respuesta =
        await fetch(

            "./estado_tienda.txt?t="

            +

            Date.now(),

            {

                method:"GET",

                cache:"reload",

                headers:{

                    "Cache-Control":
                    "no-cache",

                    "Pragma":
                    "no-cache",

                    "Expires":
                    "0"

                }

            }

        );

        estadoActual =
        await respuesta.text();

        estadoActual =
        estadoActual.trim();

        /* =========================================
           GUARDAR LOCAL
        ========================================= */

        localStorage.setItem(
            "cafeteriaEstado",
            estadoActual
        );

        actualizarBoton();

    }

    catch(error){

        console.log(error);

    }

}

/* =========================================
   ACTUALIZAR BOTON
========================================= */

function actualizarBoton(){

    const btn =
    document.getElementById(
        "statusButton"
    );

    /* =========================================
       CERRADO
    ========================================= */

    if(
        estadoActual ===
        "cerrado"
    ){

        btn.classList.remove(
            "open-status"
        );

        btn.classList.add(
            "closed-status"
        );

        btn.innerHTML =
        "✖ Cerrado";

    }

    /* =========================================
       ABIERTO
    ========================================= */

    else{

        btn.classList.remove(
            "closed-status"
        );

        btn.classList.add(
            "open-status"
        );

        btn.innerHTML =
        "✔ Abierto";

    }

}

/* =========================================
   CAMBIAR ESTADO
========================================= */

async function toggleCafeteriaStatus(){

    /* =========================================
       CAMBIAR VARIABLE
    ========================================= */

    if(
        estadoActual ===
        "cerrado"
    ){

        estadoActual =
        "abierto";

    }

    else{

        estadoActual =
        "cerrado";

    }

    /* =========================================
       GUARDAR LOCAL
    ========================================= */

    localStorage.setItem(
        "cafeteriaEstado",
        estadoActual
    );

    /* =========================================
       ACTUALIZAR BOTON
    ========================================= */

    actualizarBoton();

    /* =========================================
       GUARDAR TXT
    ========================================= */

    try{

        const respuesta =
        await fetch(
            "./API/cambiar_estado.php",
            {

                method:"POST",

                headers:{
                    "Content-Type":
                    "application/json"
                },

                body:JSON.stringify({

                    estado:estadoActual

                })

            }
        );

        const resultado =
        await respuesta.json();

        console.log(resultado);

    }

    catch(error){

        console.log(error);

    }

}

/* =========================================
   TIEMPO REAL
========================================= */

setInterval(()=>{

    cargarEstado();

},500);

/* =========================================
   MOSTRAR FORM
========================================= */

function mostrarFormulario(){

    const form =
    document.getElementById(
        "formSection"
    );

    form.scrollIntoView({

        behavior:"smooth"

    });

}

/* =========================================
   PEDIDOS
========================================= */

function verPedidos(){

    window.location.href =
    "pedidoscafeteria.html";

}
/* =========================================
   FORMULARIO
========================================= */

const productForm =
document.getElementById(
    "productForm"
);

productForm.addEventListener(

    "submit",

    async function(event){

        event.preventDefault();

        const formData =
        new FormData();

        const usuario_id =
        localStorage.getItem(
            "usuario_id"
        );

        const cafeteria =
        localStorage.getItem(
            "nombreUsuario"
        );

        formData.append(
            "nombre",
            document.getElementById(
                "nombreProducto"
            ).value
        );

        formData.append(
            "descripcion",
            document.getElementById(
                "descripcionProducto"
            ).value
        );

        formData.append(
            "precio",
            document.getElementById(
                "precioProducto"
            ).value
        );

        formData.append(
            "categoria",
            document.getElementById(
                "categoriaProducto"
            ).value
        );

        formData.append(
            "usuario_id",
            usuario_id
        );

        formData.append(
            "cafeteria",
            cafeteria
        );

        const imagen =
        document.getElementById(
            "imagenProducto"
        ).files[0];

        if(imagen){

            formData.append(
                "imagen",
                imagen
            );

        }

        try{

            const respuesta =
            await fetch(
                "./API/agregarProducto.php",
                {
                    method:"POST",
                    body:formData
                }
            );

            const resultado =
            await respuesta.json();

            if(resultado.success){

                alert(
                    "✅ Producto agregado"
                );

                productForm.reset();

                cargarProductos();

            }

            else{

                alert(
                    resultado.error ||
                    "❌ Error al guardar producto"
                );

            }

        }

        catch(error){

            console.log(error);

            alert(
                "❌ Error servidor"
            );

        }

    }

);
/* =========================================
   PRODUCTOS
========================================= */

async function cargarProductos(){

    try{

        const respuesta =
        await fetch(
            "./API/obtener_productos.php?t="
            +
            Date.now()
        );

        const productos =
        await respuesta.json();

        const contenedor =
        document.getElementById(
            "productsGrid"
        );

        contenedor.innerHTML = "";

        productos.forEach(producto=>{

            contenedor.innerHTML += `

            <div class="product-card">

                <div class="product-image">

                    <img src="${producto.imagen}">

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

                    <div class="product-buttons">

                        <button
                        class="edit-btn"
                        onclick="editarProducto(${producto.id})">

                            ✏ Editar

                        </button>

                        <button
                        class="delete-btn"
                        onclick="eliminarProducto(${producto.id})">

                            🗑 Eliminar

                        </button>

                    </div>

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
   EDITAR
========================================= */

async function editarProducto(id){

    const nuevoNombre =
    prompt(
        "Nuevo nombre"
    );

    if(!nuevoNombre){

        return;

    }

    try{

        await fetch(
            "./API/editar_producto.php",
            {

                method:"POST",

                headers:{
                    "Content-Type":
                    "application/json"
                },

                body:JSON.stringify({

                    id:id,
                    nombre:nuevoNombre

                })

            }
        );

        cargarProductos();

    }

    catch(error){

        console.log(error);

    }

}

/* =========================================
   ELIMINAR
========================================= */

async function eliminarProducto(id){

    if(
        !confirm(
            "¿Eliminar producto?"
        )
    ){

        return;

    }

    try{

        await fetch(
            "./API/eliminar_producto.php?id="
            +
            id
        );

        cargarProductos();

    }

    catch(error){

        console.log(error);

    }

}

/* =========================================
   LOGOUT
========================================= */

function logoutUser(){

    /* =========================================
       BORRAR TODO
    ========================================= */

    localStorage.clear();

    /* =========================================
       REDIRECCION
    ========================================= */

    window.location.href =
    "./login.html";

}