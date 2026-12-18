# KPI — historique comparatif et mesures futures

## KPI 1 — PR fusionnées cumulées (données GitHub)
| Date | Valeur |
|---|---:|
| 30/10/2026 | 2 |
| 04/11/2026 | 14 |
| 05/11/2026 | 15 |

Cette série mesure **l'activité d'intégration**, **pas** la réalisation du MVP. Source : dates `merged_at` des PR dans GitHub.

## KPI 2 — réussite CI backend
| Date | État | Preuve |
|---|---|---|
| 05/11/2026 | Tests unitaires + E2E API réussis | [Actions #42124966749](https://github.com/epiverse-epitech/epiverse/actions/runs/42124966749) |
| 06/11/2026 | Tests unitaires + E2E API réussis | [Actions #42202615403](https://github.com/epiverse-epitech/epiverse/actions/runs/42202615403) |

**Limite :** le job Expo était `skipped` : aucune déduction sur le frontend.

## KPI 3 — installation à froid : durée et PDR
| Date | Procédure (révision) | Exécutant | Durée | PDR | Résultat |
|---|---|---|---:|---:|---|
| 18/12/2026 | README de `main`, « Installation locale » : API (`81d15c6`) | Baye | 54 s | 0 % | Réussi |
| 18/12/2026 | README de la PR #211, « Démarrer » : produit complet avec Docker (`565e7bc`) | Baye | 1 min 27 s | 75 % | Réussi |
| 18/12/2026 | README de `develop`, « Démarrer » (`81d15c6`) | Baye | — | 200 % | Échec : produit non lancé |
| Rapporté le 18/12/2026 | README de `main`, « Installation locale » : API | Belaid | ≈ 10 min | 0 % (déclaré) | Réussi, sans erreur |
| À faire | README de `main`, « Installation locale », dans un dossier neuf | Belaid | | | |

PDR = actions non prescrites / actions prescrites × 100 ; règles et détail des actions dans [Installation à froid](Installation-a-froid.md).

**Limite :** sur un portable, le premier lancement sera plus long : les images du produit complet occupent environ 3 Go sur le disque.

## KPI produit à instrumenter
| KPI | Cible de test proposée | Conditions à consigner |
|---|---|---|
| Réactivité interface | p95 ≤ 200 ms pour actions choisies | appareil, navigateur, scénario |
| API | p95 ≤ 500 ms sous charge définie | endpoint, simultanéité, erreurs et période |
| Accessibilité | 0 obstacle critique parcours MVP | clavier, zoom, lecteur d'écran, audit manuel |
| Campus | FPS p5 ≥ 30 mobile, ≥ 60 desktop **sous scène définie** | résolution, nombre avatars, appareil, média actif, fenêtre 60 s |
| Monde temps réel | latence, pertes et reconnexions mesurées | 2 puis 50 participants, région et réseau |
| Audio/vidéo | délai connexion, interruptions et coût / utilisateur-minute | route réseau/TURN, permission, nombre flux |
| Staging | 99 % cible sur fenêtre 7 jours | sondes et incidents, environnement réel |

Les cibles ne sont **pas** des résultats. Les métriques produit restent N/A tant que l'application et les bancs d'essai ne les produisent pas.

Le détail du protocole est dans [KPI du pilotage](../docs/pilotage/KPI.md).
