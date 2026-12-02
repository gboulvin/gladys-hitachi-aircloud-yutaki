# Hitachi airCloud / Yutaki

Control your Hitachi air conditioners and heat pumps from Gladys, through the airCloud cloud (account of the Hitachi airCloud Home app).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Hitachi airCloud / Yutaki** and click **Install**.
3. Wait for the container to start.

## Configuration

Enter the **e-mail** (or mobile number) and **password** of your airCloud Home account, then save. The **Test the connection** button tells how many units were found. The refresh interval defaults to 5 minutes (60 s minimum). Access is cloud-only: it needs an internet connection.

## Usage

Open the **Discovery** tab and add your units. Each unit offers power, mode (auto, cooling, heating, dry, fan), target temperature (16 to 30 °C), fan speed and the room temperature. Changes made with the remote or the app are picked up at the next refresh.

## Scenes and dashboards

- **Triggers**: _Unit turned on or off_ and _Unit mode changed_ (filter by unit, state or mode).
- **Actions**: _Turn a unit on or off_, _Set the target temperature_, _Refresh the units_.
- **Widget** _Units overview_: room temperatures, mode and target of each unit, and a refresh button.

> The airCloud API is not public and may change: if the connection stops working after an airCloud update, check for a new version of the integration.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-hitachi-aircloud-yutaki/issues).
