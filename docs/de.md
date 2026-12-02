# Hitachi airCloud / Yutaki

Steuern Sie Ihre Hitachi-Klimaanlagen und Wärmepumpen über die airCloud-Cloud (Konto der Hitachi airCloud Home App) aus Gladys.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Hitachi airCloud / Yutaki** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Geben Sie **E-Mail** (oder Mobilnummer) und **Passwort** Ihres airCloud-Home-Kontos ein und speichern Sie. Die Taste **Verbindung testen** zeigt, wie viele Geräte gefunden wurden. Das Aktualisierungsintervall beträgt standardmäßig 5 Minuten (mindestens 60 s). Der Zugriff erfolgt nur über die Cloud und braucht eine Internetverbindung.

## Verwendung

Öffnen Sie den Tab **Erkennung** und fügen Sie Ihre Geräte hinzu. Jedes Gerät bietet Betrieb, Modus (Auto, Kühlen, Heizen, Trocknen, Lüften), Zieltemperatur (16 bis 30 °C), Lüftergeschwindigkeit und Raumtemperatur. Änderungen per Fernbedienung oder App werden bei der nächsten Aktualisierung übernommen.

## Szenen und Dashboards

- **Auslöser**: _Gerät ein- oder ausgeschaltet_ und _Modus des Geräts geändert_ (Filter nach Gerät, Zustand oder Modus).
- **Aktionen**: _Gerät ein- oder ausschalten_, _Zieltemperatur einstellen_, _Geräte aktualisieren_.
- **Widget** _Geräteübersicht_: Raumtemperatur, Modus und Sollwert jedes Geräts sowie eine Aktualisieren-Taste.

> Die airCloud-API ist nicht öffentlich und kann sich ändern: Funktioniert die Verbindung nach einem airCloud-Update nicht mehr, suchen Sie nach einer neuen Version der Integration.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-hitachi-aircloud-yutaki/issues).
