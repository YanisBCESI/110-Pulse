# Démonstration locale 110-Pulse

## Installation dans WSL

Depuis la racine du projet :

```bash
composer update endroid/qr-code
php bin/console cache:clear
```

Le QR code est généré côté Symfony en SVG : aucune API ou ressource externe n'est appelée pour le produire.

## Démarrer le serveur

Avec Symfony CLI :

```bash
symfony server:start --listen-ip=0.0.0.0 --port=8000
```

Ou, si Symfony CLI n'est pas installé :

```bash
php -S 0.0.0.0:8000 -t public
```

Ouvre ensuite `http://localhost:8000` sur le PC.

## Rendre WSL accessible au téléphone

Le téléphone et le PC doivent pouvoir communiquer sur le même réseau. Le serveur WSL doit écouter sur `0.0.0.0`, pas seulement sur `127.0.0.1`.

### WSL2 en mode réseau NAT (configuration habituelle)

1. Dans WSL, récupère l'adresse IP de la VM :

   ```bash
   hostname -I | awk '{print $1}'
   ```

2. Dans PowerShell lancé en administrateur, remplace `IP_WSL` par l'adresse trouvée :

   ```powershell
   netsh interface portproxy add v4tov4 listenaddress=0.0.0.0 listenport=8000 connectaddress=IP_WSL connectport=8000
   New-NetFirewallRule -DisplayName "110-Pulse Demo" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
   ```

3. Dans Windows, lance `ipconfig` et repère l'adresse IPv4 de l'interface Wi-Fi connectée au point d'accès. C'est cette adresse qu'il faut saisir dans le champ « Adresse IPv4 du PC » de 110-Pulse.

Si l'adresse IP de WSL change après un redémarrage, il faudra mettre à jour la règle `portproxy`.

### WSL2 en mode réseau mirrored

Si WSL utilise le mode réseau mirrored, le transfert `portproxy` peut être inutile. Garde le serveur sur `0.0.0.0:8000`, autorise le port TCP 8000 dans le pare-feu Windows et utilise l'IPv4 du PC dans le champ de l'éditeur.

## Test de la démo

1. Ouvre l'éditeur sur le PC.
2. Saisis l'IPv4 du PC et vérifie que le QR code apparaît.
3. Scanne le QR code avec le téléphone.
4. Vérifie que la page spectateur s'ouvre et indique « Connecté à la régie ».
5. Importe une image, règle le nombre de rangées et de places, puis clique sur « Diffuser sur le téléphone ».
6. La mosaïque apparaît sur le téléphone. Modifie la rangée et la place pour voir la couleur du pixel correspondant.

Si le téléphone est lui-même le point d'accès auquel le PC est connecté, il est possible que le partage de connexion empêche l'accès aux appareils clients. Dans ce cas, teste d'abord l'URL directement dans le navigateur du téléphone. Si elle ne répond pas, crée plutôt un point d'accès mobile depuis Windows et connecte le téléphone à ce réseau.

## Limites de cette version

Cette version est une démo mono-régie : la dernière image est conservée dans `var/110pulse_demo.json`, et les téléphones interrogent le serveur toutes les 500 ms pour détecter une nouvelle version. Ce mécanisme suffit pour valider le parcours PC → téléphone, mais il ne remplace pas encore un système WebSocket destiné à plusieurs centaines de spectateurs.
