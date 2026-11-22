let currentRole = "cafeteria";

/* =========================================
   CAMBIAR ROL
========================================= */

function selectRole(role){

    currentRole = role;

    const buttons =
    document.querySelectorAll(".role-btn");

    buttons.forEach(btn=>{

        btn.classList.remove("active");

    });

    if(role === "cafeteria"){

        buttons[0]
        .classList.add("active");

        document
        .getElementById("userInput")
        .placeholder =
        "Correo electrónico";

    }

    else{

        buttons[1]
        .classList.add("active");

        document
        .getElementById("userInput")
        .placeholder =
        "Número de control";

    }

}

/* =========================================
   LOGIN
========================================= */

async function iniciarSesion(event){

    event.preventDefault();

    const usuario =
    document.getElementById(
        "userInput"
    ).value.trim();

    const password =
    document.getElementById(
        "userPasswordInput"
    ).value.trim();

    try{

        const respuesta =
        await fetch(
            "./API/login.php",
            {

                method:"POST",

                headers:{
                    "Content-Type":
                    "application/json"
                },

                body:JSON.stringify({

                    usuario,
                    password,
                    rol:currentRole

                })

            }
        );

        const resultado =
        await respuesta.json();

        console.log(resultado);

        if(resultado.success){

            /* =========================================
               NOMBRE USUARIO
            ========================================= */

            const nombreUsuario =

            resultado.nombre ||

            resultado.usuario ||

            usuario;

            /* =========================================
               GUARDAR DATOS
            ========================================= */

            localStorage.setItem(
                "nombreUsuario",
                nombreUsuario
            );

            /* =========================================
               MATRICULA
            ========================================= */

            localStorage.setItem(
                "matriculaUsuario",
                resultado.matricula ||
                usuario
            );

            /* =========================================
               UNIVERSIDAD
            ========================================= */

            localStorage.setItem(
                "universidadUsuario",
                resultado.universidad ||
                "Tecnológico de Cancún"
            );

            /* =========================================
               ID
            ========================================= */

            localStorage.setItem(
                "usuario_id",
                resultado.id
            );

            /* =========================================
               ROL
            ========================================= */

            localStorage.setItem(
                "rolUsuario",
                resultado.rol
            );

            console.log(
                "ID GUARDADO:",
                resultado.id
            );

            console.log(
                "NOMBRE:",
                nombreUsuario
            );

            console.log(
                "MATRICULA:",
                resultado.matricula
            );

            console.log(
                "UNIVERSIDAD:",
                resultado.universidad
            );

            /* =========================================
               REDIRECCION
            ========================================= */

            if(
                resultado.rol
                ===
                "alumno"
            ){

                window.location.href =
                "./interfazalumno.html";

            }

            else{

                window.location.href =
                "./interfazcafeteria.html";

            }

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
            "Error servidor"
        );

    }

}

/* =========================================
   CARGAR DATOS USUARIO
========================================= */

window.addEventListener(
    "DOMContentLoaded",
    () => {

        /* NOMBRE */

        const nombre =

        localStorage.getItem(
            "nombreUsuario"
        );

        /* MATRICULA */

        const matricula =

        localStorage.getItem(
            "matriculaUsuario"
        );

        /* UNIVERSIDAD */

        const universidad =

        localStorage.getItem(
            "universidadUsuario"
        );

        /* =========================================
           NOMBRE
        ========================================= */

        if(nombre){

            document
            .querySelectorAll(
                ".userName"
            )
            .forEach(
                elemento => {

                    elemento.textContent =
                    nombre;

                }
            );

        }

        /* =========================================
           MATRICULA
        ========================================= */

        if(matricula){

            document
            .querySelectorAll(
                ".matriculaUsuario"
            )
            .forEach(
                elemento => {

                    elemento.textContent =
                    matricula;

                }
            );

        }

        /* =========================================
           UNIVERSIDAD
        ========================================= */

        if(universidad){

            document
            .querySelectorAll(
                ".universidadUsuario"
            )
            .forEach(
                elemento => {

                    elemento.textContent =
                    universidad;

                }
            );

        }

    }
);

/* =========================================
   EVENTO LOGIN
========================================= */

document
.getElementById("loginForm")
.addEventListener(
    "submit",
    iniciarSesion
);

/* =========================================
   REGISTRO
========================================= */

function goToRegister(){

    window.location.href =
    "./registro.html";

}

/* =========================================
   LOGOUT
========================================= */

function logoutUser(){

    localStorage.removeItem(
        "nombreUsuario"
    );

    localStorage.removeItem(
        "matriculaUsuario"
    );

    localStorage.removeItem(
        "universidadUsuario"
    );

    localStorage.removeItem(
        "usuario_id"
    );

    localStorage.removeItem(
        "rolUsuario"
    );

    window.location.href =
    "./index.html";

}