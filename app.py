
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)


def simuler(taches, algorithme, horizon):
    jobs = []
    gantt = []
    echeances_ratees = []
    prochain_id = 0

    for t in range(horizon):

        # 1. Libération des nouvelles tâches
        for i, task in enumerate(taches):
            if t % task["periode"] == 0:
                jobs.append({
                    "id": prochain_id,
                    "nom": task["nom"],
                    "indice": i,
                    "release": t,
                    "deadline": t + task["deadline"],
                    "remaining": task["execution"],
                    "periode": task["periode"],
                    "deadline_relative": task["deadline"],
                    "missed": False
                })
                prochain_id += 1

        # 2. Détection des échéances dépassées
        for job in jobs:
            if job["deadline"] == t and job["remaining"] > 0:
                if not job["missed"]:
                    job["missed"] = True
                    echeances_ratees.append({
                        "tache": job["nom"],
                        "date_limite": job["deadline"],
                        "temps_restant": job["remaining"]
                    })

        # 3. Recherche des tâches prêtes
        prets = [j for j in jobs if j["remaining"] > 0]
        choisi = None

        if prets:

            if algorithme == "RM":
                choisi = min(
                    prets,
                    key=lambda j: (
                        j["periode"],
                        j["release"],
                        j["indice"]
                    )
                )

            elif algorithme == "DM":
                choisi = min(
                    prets,
                    key=lambda j: (
                        j["deadline_relative"],
                        j["release"],
                        j["indice"]
                    )
                )

            elif algorithme == "EDF":
                choisi = min(
                    prets,
                    key=lambda j: (
                        j["deadline"],
                        j["release"],
                        j["indice"]
                    )
                )

            elif algorithme == "LLF":
                choisi = min(
                    prets,
                    key=lambda j: (
                        j["deadline"] - t - j["remaining"],
                        j["deadline"],
                        j["release"],
                        j["indice"]
                    )
                )

        # 4. Exécution du processeur
        if choisi:
            choisi["remaining"] -= 1
            nom = choisi["nom"]
        else:
            nom = "Inactif"

        # 5. Construction du diagramme de Gantt
        if gantt and gantt[-1]["tache"] == nom:
            gantt[-1]["fin"] = t + 1
        else:
            gantt.append({
                "tache": nom,
                "debut": t,
                "fin": t + 1
            })

    # 6. Vérification des deadlines à la fin de l'horizon
    for job in jobs:
        if job["deadline"] == horizon and job["remaining"] > 0:
            if not job["missed"]:
                job["missed"] = True
                echeances_ratees.append({
                    "tache": job["nom"],
                    "date_limite": job["deadline"],
                    "temps_restant": job["remaining"]
                })

    # 7. Tâches encore en attente
    en_attente = [
        {
            "tache": j["nom"],
            "temps_restant": j["remaining"],
            "deadline": j["deadline"]
        }
        for j in jobs if j["remaining"] > 0
    ]

    utilisation = sum(
        task["execution"] / task["periode"]
        for task in taches
    )

    return {
        "algorithme": algorithme,
        "gantt": gantt,
        "echeances_ratees": echeances_ratees,
        "nombre_retards": len(echeances_ratees),
        "utilisation": round(utilisation * 100, 2),
        "faisable_sur_horizon": len(echeances_ratees) == 0,
        "en_attente": en_attente,
        "horizon": horizon
    }


@app.route("/")
def accueil():
    return render_template("index.html")


@app.route("/simuler", methods=["POST"])
def lancer_simulation():

    try:
        donnees = request.get_json()

        if not donnees:
            return jsonify({"erreur": "Données manquantes."}), 400

        taches = donnees.get("taches", [])
        horizon = int(donnees.get("horizon", 30))

        if not taches:
            return jsonify({"erreur": "Ajoutez au moins une tâche."}), 400

        if horizon < 1 or horizon > 500:
            return jsonify({
                "erreur": "L'horizon doit être entre 1 et 500."
            }), 400

        noms = set()

        for task in taches:

            nom = str(task["nom"]).strip()
            c = int(task["execution"])
            periode = int(task["periode"])
            deadline = int(task["deadline"])

            if not nom or nom in noms:
                return jsonify({
                    "erreur": "Les noms doivent être uniques."
                }), 400

            noms.add(nom)

            if c <= 0 or periode <= 0 or deadline <= 0:
                return jsonify({
                    "erreur": "C, T et D doivent être positifs."
                }), 400

            task["nom"] = nom
            task["execution"] = c
            task["periode"] = periode
            task["deadline"] = deadline

        resultats = {}

        for algo in ["RM", "DM", "EDF", "LLF"]:
            resultats[algo] = simuler(taches, algo, horizon)

        return jsonify({"resultats": resultats})

    except (ValueError, KeyError, TypeError):
        return jsonify({
            "erreur": "Vérifiez les valeurs saisies."
        }), 400


if __name__ == "__main__":
    app.run(debug=True)
