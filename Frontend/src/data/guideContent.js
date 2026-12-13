export const USER_GUIDE_SECTIONS = [
  {
    id: 'a-propos',
    numero: '1',
    icon: 'fa-solid fa-hospital',
    titre: 'À quoi sert le site ?',
    intro:
      "Le site de la Fondation du CHU de Québec présente les espaces des hôpitaux du CHU pouvant porter un nom (par exemple celui d'un donateur ou d'un partenaire corporatif). Vous pouvez parcourir les emplacements, consulter leur tarification et leurs disponibilités, puis soumettre une demande de réservation.",
    callouts: [
      {
        type: 'info',
        titre: 'Navigation libre sans compte',
        texte:
          'Vous pouvez explorer la carte, les plans d’étages, les filtres et les fiches d’emplacements sans vous connecter. Un compte est requis uniquement pour réserver un emplacement et suivre vos demandes.',
      },
    ],
  },
  {
    id: 'compte',
    numero: '2',
    icon: 'fa-solid fa-user-check',
    titre: 'Créer un compte et se connecter',
    intro: 'Un compte est nécessaire pour réserver un emplacement et suivre vos réservations.',
    sousSections: [
      {
        titre: 'Créer un compte',
        etapes: [
          'Cliquez sur Connexion en haut à droite.',
          'Choisissez l’onglet Créer un compte.',
          'Entrez votre prénom, votre nom, votre courriel et un mot de passe d’au moins 8 caractères, puis confirmez-le.',
          'Cliquez sur Créer mon compte. Vous êtes connecté immédiatement.',
        ],
      },
      {
        titre: 'Se connecter et se déconnecter',
        etapes: [
          'Cliquez sur Connexion, entrez votre courriel et votre mot de passe, puis cliquez sur Se connecter.',
          'Pour vous déconnecter, cliquez sur votre nom en haut à droite, puis sur Se déconnecter.',
        ],
      },
    ],
    callouts: [
      {
        type: 'info',
        titre: 'Mot de passe temporaire',
        texte:
          "Si un administrateur a créé votre compte ou réinitialisé votre mot de passe, il vous transmet un mot de passe temporaire. À votre première connexion, le site vous demande obligatoirement d'en choisir un nouveau avant de continuer.",
      },
      {
        type: 'tip',
        titre: 'Expiration de session',
        texte:
          'Pour votre sécurité, votre session se termine après un certain temps d’inactivité. Il suffit alors de vous reconnecter.',
      },
    ],
  },
  {
    id: 'explorer',
    numero: '3',
    icon: 'fa-solid fa-map-location-dot',
    titre: 'Trouver un emplacement',
    intro:
      'La page d’accueil regroupe la carte interactive des hôpitaux, les plans d’étages et la liste complète des emplacements (qui se charge au fur et à mesure du défilement).',
    sousSections: [
      {
        titre: 'Explorer la carte des hôpitaux',
        etapes: [
          'Rendez-vous sur la page Accueil : la carte affiche tous les hôpitaux du CHU à Québec.',
          'Cliquez sur la carte d’un hôpital sous la carte pour le sélectionner et centrer la vue.',
          'Cliquez sur Voir tous les sites ou Vue globale pour revenir à l’ensemble du réseau.',
        ],
      },
      {
        titre: "Consulter les plans d'étages",
        puces: [
          'Lorsqu’un hôpital est sélectionné, son plan d’étage apparaît sous les cartes des hôpitaux.',
          'Choisissez un étage à l’aide des boutons Niveau.',
          'Chaque point (pin) représente un emplacement : cliquez dessus pour voir son nom, sa superficie et sa valeur, puis cliquez sur Consulter la fiche.',
          'Sélectionnez une période sur le plan pour distinguer visuellement les emplacements disponibles et occupés pendant ces dates.',
        ],
      },
    ],
    tableau: {
      titre: 'Utiliser les filtres de recherche',
      colonnes: ['Filtre', 'Ce qu’il fait'],
      lignes: [
        ['Recherche', 'Cherche par nom, numéro de local, secteur ou établissement.'],
        ['Établissement et secteur', 'Affiche uniquement les emplacements d’un hôpital ou d’un secteur de soins.'],
        ['Budget maximum', 'Masque les emplacements dont la valeur annuelle dépasse votre budget.'],
        ['Statut / Disponibilité', 'Affiche tous les espaces, les disponibles seulement, ou les réservés / occupés.'],
        ['Dates souhaitées', 'Conserve les emplacements libres pendant la période choisie.'],
        ['Tri', 'Trie par prix croissant, prix décroissant, ou nom de A à Z.'],
      ],
    },
    note: 'Cliquez sur Réinitialiser pour effacer tous les filtres, puis sur Voir → sur une carte pour ouvrir la fiche de l’emplacement.',
  },
  {
    id: 'fiche',
    numero: '4',
    icon: 'fa-solid fa-file-lines',
    titre: "Consulter la fiche d'un emplacement",
    intro: 'Cliquez sur un emplacement pour ouvrir sa fiche détaillée. Vous y retrouvez :',
    puces: [
      'La photo, l’hôpital et le secteur de soins ;',
      'La description complète de l’espace ;',
      'Les dimensions (superficie), l’achalandage (passages par jour) et la valeur annuelle (ainsi que la valeur sur 15 ans) ;',
      'Une icône d’information à côté de l’achalandage pour comprendre la signification de chaque niveau ;',
      'La section Statut des réservations et un calendrier pour vérifier les dates : les dates déjà réservées sont grisées et la première date libre est indiquée.',
    ],
    note: 'Pour vérifier une période précise, choisissez vos dates puis cliquez sur Vérifier les dates. Quand l’emplacement vous convient, cliquez sur Réserver l’emplacement.',
  },
  {
    id: 'reserver',
    numero: '5',
    icon: 'fa-solid fa-calendar-check',
    titre: 'Réserver un emplacement',
    intro: 'Une fois connecté et sur la page de réservation, remplissez le formulaire en quelques étapes :',
    etapes: [
      'Nom ou phrase à afficher : le texte qui apparaîtra sur l’emplacement (ex. : Marie Tremblay).',
      'Type de reconnaissance : choisissez Nomination ou Partenaire corporatif.',
      'Téléverser une image (facultatif) : ajoutez un logo ou une image (PNG, JPG, WEBP ou GIF).',
      'Date de début : sélectionnez le jour où commence la réservation (les dates grisées sont déjà occupées).',
      'Durée en années : indiquez le nombre d’années souhaité (1 an par défaut).',
      'Vérifiez la date de fin et le prix calculés automatiquement, puis cliquez sur Confirmer réservation.',
    ],
    tableau: {
      titre: 'Règles de calcul de la durée et du prix',
      colonnes: ['Règle', 'Exemple'],
      lignes: [
        ['Une année va jusqu’à la veille du même jour l’année suivante.', 'Du 15 janvier 2026 au 14 janvier 2027 = 1 an.'],
        ['Prix = valeur annuelle × nombre d’années.', '36 500 $ par année × 2 ans = 73 000 $.'],
        ['La durée minimale est d’un an.', 'Une réservation d’un jour est facturée 1 an.'],
      ],
    },
    callouts: [
      {
        type: 'info',
        titre: 'Validation par la Fondation',
        texte:
          'Votre demande est d’abord En attente. Elle devient définitive lorsqu’un administrateur la confirme. Si la période choisie chevauche une autre réservation ou inclut des dates passées, le site vous prévient et le bouton reste inactif.',
      },
    ],
  },
  {
    id: 'suivi',
    numero: '6',
    icon: 'fa-solid fa-clock-rotate-left',
    titre: 'Suivre mes réservations',
    intro:
      'Cliquez sur votre nom en haut à droite, puis sur Mes réservations. Chaque demande affiche l’emplacement, les dates, le prix et son statut.',
    tableau: {
      titre: 'Statuts des réservations',
      colonnes: ['Statut', 'Signification', 'Ce que vous pouvez faire'],
      lignes: [
        ['En attente', 'Votre demande a été reçue et attend la validation de la Fondation.', 'Modifier la période ou Annuler.'],
        ['Confirmée', 'La Fondation a accepté votre réservation.', 'Contactez la Fondation pour tout changement.'],
        ['Annulée', 'La réservation n’est plus valide.', 'Faire une nouvelle demande si besoin.'],
        ['Terminée', 'La période confirmée est passée.', 'Consultation uniquement.'],
      ],
    },
    sousSections: [
      {
        titre: 'Modifier ou annuler une réservation en attente',
        puces: [
          'Modifier : choisissez une nouvelle période, cliquez sur Enregistrer, puis confirmez. Le prix est recalculé automatiquement selon la nouvelle durée.',
          'Annuler : cliquez sur Annuler, puis confirmez pour retirer votre demande.',
        ],
      },
    ],
  },
  {
    id: 'profil',
    numero: '7',
    icon: 'fa-solid fa-id-card',
    titre: 'Gérer mon profil',
    intro: 'Cliquez sur votre nom en haut à droite, puis sur Mon profil pour gérer vos informations personnelles.',
    puces: [
      'Informations personnelles : modifiez votre prénom, votre nom ou votre courriel, puis cliquez sur Mettre à jour.',
      'Sécurité et mot de passe : entrez votre mot de passe actuel, puis saisissez le nouveau deux fois (au moins 8 caractères ; une majuscule et un chiffre le rendent plus robuste, avec un indicateur de robustesse pour vous guider).',
    ],
  },
  {
    id: 'faq',
    numero: '8',
    icon: 'fa-solid fa-circle-question',
    titre: 'Questions fréquentes',
    tableau: {
      colonnes: ['Situation', 'Solution'],
      lignes: [
        ['Le site me demande de me connecter ou affiche « Session expirée ».', 'Certaines pages (comme Mes réservations) nécessitent d’être connecté, ou votre session a expiré. Reconnectez-vous simplement.'],
        ['Le bouton de réservation est inactif ou indique « Période occupée ».', 'Choisissez une date de début valide et une période qui ne chevauche aucune réservation existante.'],
        ['Le site refuse une période qui semblait libre.', 'Une autre demande en attente occupe peut-être ces dates. Essayez une autre période.'],
        ['Je ne peux plus modifier ma réservation.', 'Seules les réservations en attente peuvent être modifiées. Pour une réservation confirmée, contactez la Fondation.'],
        ['J’ai oublié mon mot de passe.', 'Demandez à un administrateur de la Fondation de le réinitialiser : vous recevrez un mot de passe temporaire.'],
      ],
    },
  },
]

export const ADMIN_GUIDE_SECTIONS = [
  {
    id: 'admin-role',
    numero: '1',
    icon: 'fa-solid fa-shield-halved',
    titre: 'Votre rôle et accès à l’administration',
    intro:
      'En tant qu’administrateur, vous gérez le contenu du site : les emplacements, les hôpitaux, les plans d’étages, les réservations et les comptes utilisateurs. Vous conservez également toutes les fonctionnalités d’un utilisateur standard.',
    etapes: [
      'Connectez-vous avec votre compte administrateur.',
      'Ouvrez le menu Administration en haut de la page pour accéder à : Tableau de bord, Ajouter un emplacement, Gérer les hôpitaux, Réservations en attente et Toutes les réservations.',
    ],
    callouts: [
      {
        type: 'info',
        titre: 'Accès protégé',
        texte:
          'Si une personne sans droits d’administrateur tente d’ouvrir une page d’administration, elle est automatiquement redirigée vers l’accueil.',
      },
    ],
  },
  {
    id: 'admin-dashboard',
    numero: '2',
    icon: 'fa-solid fa-chart-line',
    titre: 'Le tableau de bord',
    intro: 'En haut du tableau de bord, quatre indicateurs clés résument la situation en temps réel :',
    puces: [
      'Total des espaces : nombre total d’emplacements et d’hôpitaux.',
      'Disponibles : emplacements encore libres et leur pourcentage.',
      'Attribués / Réservés : emplacements déjà pris.',
      'Potentiel philanthropique : valeur cumulée de l’ensemble des emplacements.',
    ],
    note: 'Sous ces indicateurs, trois onglets permettent de gérer les Emplacements, les Utilisateurs et les Plans d’étages.',
  },
  {
    id: 'admin-emplacements',
    numero: '3',
    icon: 'fa-solid fa-building-circle-check',
    titre: 'Gérer les emplacements',
    sousSections: [
      {
        titre: 'Rechercher et filtrer',
        puces: [
          'Dans l’onglet Emplacements, saisissez un nom ou un secteur dans la barre de recherche.',
          'Filtrez par hôpital ou par statut (disponibles ou réservés).',
        ],
      },
      {
        titre: 'Ajouter un emplacement',
        etapes: [
          'Cliquez sur Ajouter un emplacement (dans le tableau de bord ou le menu Administration).',
          'Remplissez les champs obligatoires (*) : Hôpital, Lieu spécifique (nom), Facteur de localisation (FL) et Facteur de fréquentation (FF).',
          'Complétez les champs facultatifs au besoin : numéro de local, type de lieu, catégorie, statut, description, superficie, commentaire.',
          'Valorisation totale : saisissez ce montant pour calculer automatiquement la superficie ajustée, le poids relatif et la valeur toponymique (ce montant sert uniquement au calcul et n’est pas enregistré).',
          'Image (facultatif) : téléversez une photo (JPEG, PNG ou WebP, 4 Mo maximum).',
          'Cliquez sur Ajouter l’emplacement.',
        ],
      },
      {
        titre: 'Modifier, changer le statut ou supprimer',
        puces: [
          'Modifier : cliquez sur l’icône crayon, mettez à jour les champs ou l’image (remplacer ou supprimer l’image actuelle), puis cliquez sur Enregistrer les modifications.',
          'Changer rapidement le statut : dans la colonne Statut d’attribution, cliquez sur Disponible ou Réservé pour basculer d’un état à l’autre.',
          'Voir la page publique : cliquez sur la flèche pour visualiser la fiche telle que vue par les visiteurs.',
          'Supprimer : cliquez sur la poubelle puis confirmez. La suppression est impossible si l’emplacement possède encore des réservations en attente ou confirmées.',
        ],
      },
    ],
    callouts: [
      {
        type: 'warning',
        titre: 'Points importants',
        texte:
          'Deux emplacements d’un même hôpital ne peuvent pas porter le même nom. La suppression d’un emplacement est définitive et efface également son image.',
      },
    ],
  },
  {
    id: 'admin-plans',
    numero: '4',
    icon: 'fa-solid fa-layer-group',
    titre: "Gérer les plans d'étages et les pins",
    sousSections: [
      {
        titre: "Téléverser ou modifier le plan d'un étage",
        etapes: [
          'Dans le tableau de bord, ouvrez l’onglet Plans d’étages et choisissez un hôpital.',
          'Sur la carte de l’étage, cliquez sur Téléverser un plan (ou Changer le plan).',
          'Cliquez dans la zone ou glissez l’image du plan (JPEG, PNG ou WebP, 4 Mo maximum), puis cliquez sur Enregistrer le plan.',
          'Pour retirer un plan, ouvrez la même fenêtre et cliquez sur Supprimer le plan actuel.',
        ],
      },
      {
        titre: 'Placer les emplacements (pins) sur le plan',
        etapes: [
          'Depuis la page Accueil, sélectionnez un hôpital puis l’étage souhaité.',
          'Cliquez sur Placer un pin, puis cliquez sur le plan à l’endroit exact de l’emplacement.',
          'Dans la fenêtre, choisissez l’emplacement à associer (le filtre Non placés affiche ceux qui ne sont pas encore positionnés) et confirmez.',
          'Si l’emplacement était déjà placé ailleurs, le site vous avertit et son point est déplacé au nouvel endroit.',
        ],
      },
    ],
    note: 'Pour retirer un point, cliquez dessus puis sur Supprimer ce pin. Vous pouvez aussi modifier le plan directement depuis l’accueil via Modifier le plan.',
    callouts: [
      {
        type: 'warning',
        titre: 'Suppression d’un plan',
        texte: 'Supprimer un plan d’étage retire également tous les points (pins) placés sur cet étage.',
      },
    ],
  },
  {
    id: 'admin-hopitaux',
    numero: '5',
    icon: 'fa-solid fa-hospital-user',
    titre: 'Gérer les hôpitaux',
    intro: 'Ouvrez Administration → Gérer les hôpitaux pour consulter, ajouter ou modifier les établissements.',
    sousSections: [
      {
        titre: 'Consulter les emplacements d’un hôpital',
        puces: [
          'Cliquez sur un hôpital dans la liste pour afficher en dessous le tableau de tous ses emplacements (local, catégorie, statut et valeur).',
        ],
      },
      {
        titre: 'Ajouter ou modifier un hôpital',
        etapes: [
          'Cliquez sur Ajouter un hôpital (ou sur le crayon d’un hôpital existant pour le modifier).',
          'Remplissez les champs obligatoires (*) : acronyme, nom, numéro et rue, ville, province, latitude et longitude.',
          'Pour trouver les coordonnées : cliquez sur Ouvrir l’adresse dans Google Maps, faites un clic droit sur le bâtiment, cliquez sur les deux nombres pour les copier, puis collez le premier dans Latitude et le second (avec son signe moins) dans Longitude.',
          'Ajoutez au besoin le code postal, nom court, spécialité, quartier, icône et photo, puis enregistrez.',
        ],
      },
    ],
    callouts: [
      {
        type: 'info',
        titre: 'Unicité de l’acronyme',
        texte: 'Deux hôpitaux ne peuvent pas partager le même acronyme.',
      },
    ],
  },
  {
    id: 'admin-reservations',
    numero: '6',
    icon: 'fa-solid fa-clipboard-check',
    titre: 'Gérer les réservations',
    intro: 'Ouvrez Administration → Réservations en attente (ou Toutes les réservations).',
    sousSections: [
      {
        titre: 'Filtrer et actualiser',
        puces: [
          'Utilisez les boutons de statut pour afficher les réservations En attente, Confirmées ou Annulées (le compteur s’affiche sur chaque bouton).',
          'Cliquez sur Actualiser pour recharger la liste.',
        ],
      },
      {
        titre: 'Confirmer ou annuler une réservation',
        etapes: [
          'Pour confirmer une demande En attente : cliquez sur Confirmer, vérifiez le résumé (emplacement, utilisateur, dates), puis validez.',
          'Pour annuler une réservation En attente ou Confirmée : cliquez sur Annuler, vérifiez le résumé, puis validez.',
        ],
      },
    ],
    callouts: [
      {
        type: 'tip',
        titre: 'Sécurité de la confirmation',
        texte:
          'La fenêtre de confirmation se ferme automatiquement après 20 secondes sans action afin d’éviter toute modification involontaire. Une réservation annulée ne peut plus être modifiée.',
      },
    ],
  },
  {
    id: 'admin-utilisateurs',
    numero: '7',
    icon: 'fa-solid fa-users-gear',
    titre: 'Gérer les utilisateurs',
    intro:
      'L’onglet Utilisateurs du tableau de bord répertorie tous les comptes avec leur nom, courriel et rôle (Administrateur ou Utilisateur).',
    puces: [
      'Recherchez rapidement un compte par nom ou par courriel.',
      'Gérez les rôles, l’état des comptes (activation / désactivation) ou réinitialisez un mot de passe pour générer un mot de passe temporaire à transmettre à l’utilisateur.',
      'Par sécurité, la modification ou désactivation de votre propre compte administrateur est bloquée.',
    ],
  },
]
