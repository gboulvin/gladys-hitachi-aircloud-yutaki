// Dashboard widget: an overview of the units (live temperatures bound to the
// device features, computed status rows, a refresh button).

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, featureIds } from './devices/climate.js';

const logger = createLogger({ name: 'widgets' });

export const UNITS_OVERVIEW_WIDGET = 'units_overview';
const REFRESH_ACTION = 'refresh';
// The content budget of a widget is limited: show the first units only.
const MAX_UNITS = 6;

const MODE_LABELS = {
  AUTO: { en: 'Auto', fr: 'Auto', de: 'Automatik', es: 'Automático' },
  COOLING: { en: 'Cooling', fr: 'Froid', de: 'Kühlen', es: 'Frío' },
  HEATING: { en: 'Heating', fr: 'Chauffage', de: 'Heizen', es: 'Calor' },
  DRY: { en: 'Dry', fr: 'Déshumidification', de: 'Entfeuchten', es: 'Seco' },
  FAN: { en: 'Fan', fr: 'Ventilation', de: 'Lüften', es: 'Ventilación' },
};
const OFF = { en: 'Off', fr: 'Éteint', de: 'Aus', es: 'Apagado' };

function statusValue(unit) {
  if (!unit.power) return { value: OFF, color: WIDGET_COLORS.NEUTRAL };
  const label = MODE_LABELS[unit.mode] ?? MODE_LABELS.AUTO;
  const suffix = unit.targetTemperature === null ? '' : ` ${unit.targetTemperature}°C`;
  return {
    value: Object.fromEntries(Object.entries(label).map(([lang, text]) => [lang, text + suffix])),
    color: unit.mode === 'HEATING' ? WIDGET_COLORS.WARNING : WIDGET_COLORS.INFO,
  };
}

export const WIDGETS = {
  [UNITS_OVERVIEW_WIDGET]: {
    async get(gladys, { service }) {
      logger.debug(`onWidgetGet <- ${UNITS_OVERVIEW_WIDGET}`);
      const units = service.units.slice(0, MAX_UNITS);
      const components = [];
      if (units.length === 0) {
        components.push({
          type: 'text',
          text: {
            en: 'No unit yet: configure the account, then add the units in Discovery.',
            fr: 'Aucune unité : configurez le compte, puis ajoutez les unités dans Découverte.',
            de: 'Noch keine Geräte: Konto konfigurieren, dann Geräte in der Erkennung hinzufügen.',
            es: 'Aún no hay unidades: configure la cuenta y añádalas en Descubrimiento.',
          },
        });
      } else {
        for (const unit of units) {
          components.push({
            type: 'value',
            label: unit.name,
            icon: 'thermometer',
            device_feature: featureIds(gladys, unit.id).feature(FEATURE.INDOOR_TEMPERATURE),
          });
        }
        components.push({
          type: 'status',
          items: units.map((unit) => ({
            label: unit.name,
            icon: 'wind',
            ...statusValue(unit),
          })),
        });
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: REFRESH_ACTION, params: {} },
      });
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, service }) {
      if (actionKey === REFRESH_ACTION) {
        const units = await service.refresh();
        return {
          en: `${units.length} unit(s) refreshed.`,
          fr: `${units.length} unité(s) actualisée(s).`,
          de: `${units.length} Gerät(e) aktualisiert.`,
          es: `${units.length} unidad(es) actualizada(s).`,
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Nudge the core to re-pull the widgets now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
