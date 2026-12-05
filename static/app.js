 let donneesResultats = null;
 let donneesTaches = [];
const table = document.getElementById("tableTaches");
const boutonAjouter = document.getElementById("ajouter");
const boutonSimuler = document.getElementById("simuler");


// Couleur attribuée à chaque tâche
const couleursTaches = [
    "#3498DB", // Bleu
    "#2ECC71", // Vert
    "#F39C12", // Orange
    "#9B59B6", // Violet
    "#E74C3C", // Rouge
    "#16A085", // Turquoise
    "#E84393", // Rose
    "#7F8C8D"  // Gris
];

// Récupérer la couleur d'une tâche
function obtenirCouleur(nomTache) {

    const taches = lireTaches();

    const index = taches.findIndex(t => t.nom === nomTache);

    if (index === -1) {
        return "#34495E";
    }

    return couleursTaches[index % couleursTaches.length];
}

// Ajouter une tâche
function ajouterTache(nom = "", c = 1, periode = 5, deadline = 5) {

    const ligne = document.createElement("tr");

    function creerCellule(classe, valeur, type = "text") {
        const td = document.createElement("td");
        const input = document.createElement("input");

        input.className = classe;
        input.type = type;
        input.value = valeur;

        if (type === "number") {
            input.min = "1";
        }

        td.appendChild(input);
        ligne.appendChild(td);
    }

    creerCellule("nom", nom);
    creerCellule("execution", c, "number");
    creerCellule("periode", periode, "number");
    creerCellule("deadline", deadline, "number");

    const tdAction = document.createElement("td");
    const supprimer = document.createElement("button");

    supprimer.textContent = "Supprimer";
    supprimer.className = "delete";

    supprimer.addEventListener("click", () => {
        ligne.remove();
    });

    tdAction.appendChild(supprimer);
    ligne.appendChild(tdAction);

    table.appendChild(ligne);
}

// Tâches proposées au démarrage
ajouterTache("T1", 2, 5, 5);
ajouterTache("T2", 1, 4, 4);
ajouterTache("T3", 2, 10, 10);

// Bouton ajouter
boutonAjouter.addEventListener("click", () => {
    ajouterTache();
});

// Récupérer les tâches
function lireTaches() {

    const lignes = [...table.querySelectorAll("tr")];

    return lignes.map(ligne => ({
        nom: ligne.querySelector(".nom").value.trim(),
        execution: Number(ligne.querySelector(".execution").value),
        periode: Number(ligne.querySelector(".periode").value),
        deadline: Number(ligne.querySelector(".deadline").value)
    }));
}

// Lancer les simulations
boutonSimuler.addEventListener("click", async () => {

    const erreur = document.getElementById("erreur");
    const section = document.getElementById("resultats");

    erreur.textContent = "";

    const taches = lireTaches();
    const horizon = Number(document.getElementById("horizon").value);

    // Vérification des données
    if (!taches.length) {
        erreur.textContent = "Ajoutez au moins une tâche.";
        return;
    }

    if (taches.some(t =>
        !t.nom ||
        !Number.isInteger(t.execution) ||
        !Number.isInteger(t.periode) ||
        !Number.isInteger(t.deadline) ||
        t.execution <= 0 ||
        t.periode <= 0 ||
        t.deadline <= 0
    )) {
        erreur.textContent = "Vérifiez les paramètres des tâches.";
        return;
    }

    if (new Set(taches.map(t => t.nom)).size !== taches.length) {
        erreur.textContent = "Les noms des tâches doivent être uniques.";
        return;
    }

    if (!Number.isInteger(horizon) || horizon < 1 || horizon > 500) {
        erreur.textContent = "Horizon invalide : entre 1 et 500.";
        return;
    }

    boutonSimuler.disabled = true;
    boutonSimuler.textContent = "Simulation en cours...";

    try {

        const reponse = await fetch("/simuler", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                taches: taches,
                horizon: horizon
            })
        });

        const data = await reponse.json();

        if (!reponse.ok) {
            throw new Error(data.erreur || "Erreur de simulation.");
        }

        donneesResultats = data.resultats;
        donneesTaches = taches;

        section.classList.remove("hidden");

        afficherComparaison();
        afficherGantt("RM");

        section.scrollIntoView({
            behavior: "smooth"
        });

    } catch (e) {

        erreur.textContent = e.message;

    } finally {

        boutonSimuler.disabled = false;
        boutonSimuler.textContent = "Lancer les 4 simulations";
    }
});

// Comparer les algorithmes
function afficherComparaison() {

    const conteneur = document.getElementById("comparaison");

    conteneur.innerHTML = "";

    for (const algo of ["RM", "DM", "EDF", "LLF"]) {

        const resultat = donneesResultats[algo];

        const carte = document.createElement("div");
        carte.className = "result-card";

        const titre = document.createElement("h3");
        titre.textContent = algo;

        const utilisation = document.createElement("p");
        utilisation.textContent =
            "Utilisation CPU : " + resultat.utilisation + "%";

        const retards = document.createElement("p");
        retards.textContent =
            "Échéances dépassées : " + resultat.nombre_retards;

        const statut = document.createElement("p");

        statut.textContent = resultat.nombre_retards === 0
            ? "Aucun retard observé"
            : "Des retards ont été détectés";

        statut.className =
            resultat.nombre_retards === 0 ? "good" : "bad";

        carte.append(titre, utilisation, retards, statut);

        conteneur.appendChild(carte);
    }
}

// Afficher un diagramme individuel pour chaque tâche
function afficherDiagrammesIndividuels(algo) {

    const resultat = donneesResultats[algo];
    const conteneur = document.getElementById("gantt-individuels");

    conteneur.innerHTML = "";

    const horizon = resultat.horizon;

    donneesTaches.forEach(task => {

        // Créer une ligne pour la tâche
        const ligne = document.createElement("div");
        ligne.className = "individual-row";

        // Nom et couleur de la tâche
        const etiquette = document.createElement("div");
        etiquette.className = "individual-task-label";

        const couleur = document.createElement("span");
        couleur.className = "individual-task-color";
        couleur.style.backgroundColor = obtenirCouleur(task.nom);

        const nom = document.createElement("span");
        nom.textContent = task.nom;

        etiquette.append(couleur, nom);

        // Créer la ligne du diagramme
        const timeline = document.createElement("div");
        timeline.className = "individual-timeline";

        // Une case par unité de temps
        const execution = Array(horizon).fill(false);

        // Repérer les périodes pendant lesquelles la tâche s'exécute
        resultat.gantt.forEach(segment => {

            if (segment.tache === task.nom) {

                for (
                    let t = Math.max(0, segment.debut);
                    t < Math.min(horizon, segment.fin);
                    t++
                ) {
                    execution[t] = true;
                }
            }
        });

        // Afficher les cases
        execution.forEach((active, t) => {

            const caseTemps = document.createElement("div");

            caseTemps.className = "individual-slot";

            if (active) {
                caseTemps.classList.add("active");
                caseTemps.style.backgroundColor =
                    obtenirCouleur(task.nom);

                caseTemps.title =
                    task.nom + " : " + t + " à " + (t + 1);
            } else {
                caseTemps.title = "Inactivité : " + t;
            }

            timeline.appendChild(caseTemps);
        });

        ligne.append(etiquette, timeline);
        conteneur.appendChild(ligne);
    });
}

// Afficher le diagramme de Gantt


function afficherGantt(algo) {

    const resultat = donneesResultats[algo];
    const conteneur = document.getElementById("gantt");
    const details = document.getElementById("details");

    document.querySelectorAll(".tabs button").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.algo === algo);
    });

    conteneur.innerHTML = "";
    afficherDiagrammesIndividuels(algo);

    const titre = document.createElement("h3");
    titre.textContent = "Ordonnancement " + algo;

    const timeline = document.createElement("div");
    timeline.className = "timeline";

    const horizon = resultat.horizon;

    resultat.gantt.forEach(segment => {

        const bloc = document.createElement("div");
        bloc.className = "segment";

        if (segment.tache === "Inactif") {
            bloc.classList.add("idle");
        } else {
            bloc.style.backgroundColor = obtenirCouleur(segment.tache);
        }

        bloc.style.width =
            ((segment.fin - segment.debut) / horizon * 100) + "%";

        bloc.textContent = segment.tache;
        bloc.title = segment.tache + " : " +
            segment.debut + " à " + segment.fin;

        timeline.appendChild(bloc);
    });

    const labels = document.createElement("div");
    labels.className = "time-labels";

    for (let t = 0; t <= horizon; t++) {
        const label = document.createElement("span");
        label.textContent = t;
        label.style.left = (t / horizon * 100) + "%";
        labels.appendChild(label);
    }

    conteneur.append(titre, timeline, labels);

    details.innerHTML = "";

    const titreDetails = document.createElement("h3");
    titreDetails.textContent = "Analyse des résultats";
    details.appendChild(titreDetails);

    const informations = [
        "Algorithme : " + algo,
        "Utilisation CPU : " + resultat.utilisation + "%",
        "Échéances dépassées : " + resultat.nombre_retards,
        "Jobs encore en attente : " + resultat.en_attente.length
    ];

    informations.forEach(info => {
        const p = document.createElement("p");
        p.textContent = info;
        details.appendChild(p);
    });

    if (resultat.echeances_ratees.length > 0) {

        const titreRetards = document.createElement("h4");
        titreRetards.textContent = "Échéances dépassées";
        details.appendChild(titreRetards);

        resultat.echeances_ratees.forEach(e => {
            const p = document.createElement("p");
            p.textContent = e.tache +
                " : deadline " + e.date_limite +
                ", temps restant " + e.temps_restant;
            p.className = "bad";
            details.appendChild(p);
        });

    } else {

        const p = document.createElement("p");
        p.textContent = "Aucun dépassement observé.";
        p.className = "good";
        details.appendChild(p);
    }
}

// Boutons RM, DM, EDF et LLF
document.querySelectorAll(".tabs button").forEach(btn => {

    btn.addEventListener("click", () => {

        if (donneesResultats) {
            afficherGantt(btn.dataset.algo);
        }

    });

});
