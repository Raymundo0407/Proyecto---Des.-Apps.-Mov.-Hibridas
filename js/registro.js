const registerForm =
document.getElementById("registerForm");

const studentBtn =
document.getElementById("studentBtn");

const cafeteriaBtn =
document.getElementById("cafeteriaBtn");

const dynamicInput =
document.getElementById("dynamicInput");

const activationInput =
document.getElementById("activationInput");

const fullNameInput =
document.getElementById("fullNameInput");

let currentRole = "alumno";

/* ALUMNO */

studentBtn.addEventListener("click", ()=>{

    currentRole = "alumno";

    studentBtn.classList.add("active");

    cafeteriaBtn.classList.remove("active");

    /* PLACEHOLDERS */

    fullNameInput.placeholder =
    "Nombre completo";

    dynamicInput.placeholder =
    "Número de control";

    dynamicInput.type = "text";

    activationInput.style.display =
    "none";

});

/* CAFETERIA */

cafeteriaBtn.addEventListener("click", ()=>{

    currentRole = "cafeteria";

    cafeteriaBtn.classList.add("active");

    studentBtn.classList.remove("active");

    /* PLACEHOLDERS */

    fullNameInput.placeholder =
    "Nombre de tu cafetería";

    dynamicInput.placeholder =
    "Correo electrónico";

    dynamicInput.type = "email";

    activationInput.style.display =
    "block";

});

/* REGISTRO */

registerForm.addEventListener(
"submit",
async(event)=>{

    event.preventDefault();

    const nombre =
    fullNameInput.value.trim();

    const dato =
    dynamicInput.value.trim();

    const universidad =
    document
    .getElementById("universityInput")
    .value
    .trim();

    const numeroActivacion =
    activationInput.value.trim();

    const password =
    document
    .getElementById("passwordInput")
    .value
    .trim();

    try{

        const response =
        await fetch(
            "./API/registro.php",
            {

                method:"POST",

                headers:{
                    "Content-Type":
                    "application/json"
                },

                body:JSON.stringify({

                    rol:currentRole,

                    nombre:nombre,

                    dato:dato,

                    universidad:universidad,

                    numeroActivacion:
                    numeroActivacion,

                    password:password

                })

            }
        );

        const resultado =
        await response.json();

        if(resultado.success){

            alert(resultado.message);

            window.location.href =
            "login.html";

        }

        else{

            alert(resultado.message);

        }

    }

    catch(error){

        console.log(error);

        alert("Error del servidor");

    }

});