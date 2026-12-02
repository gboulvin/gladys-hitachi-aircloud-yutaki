// Texts shown by the code, in the four languages of the integration.
export const MESSAGES = {
  notConfigured: {
    en: 'Enter your airCloud e-mail and password in the configuration.',
    fr: "Saisissez l'e-mail et le mot de passe airCloud dans la configuration.",
    de: 'Geben Sie E-Mail und Passwort von airCloud in der Konfiguration ein.',
    es: 'Introduzca el correo y la contraseña de airCloud en la configuración.',
  },
  authFailed: {
    en: 'airCloud refused the sign-in: check the e-mail and password.',
    fr: "airCloud a refusé la connexion : vérifiez l'e-mail et le mot de passe.",
    de: 'airCloud hat die Anmeldung abgelehnt: E-Mail und Passwort prüfen.',
    es: 'airCloud rechazó el inicio de sesión: compruebe el correo y la contraseña.',
  },
  cloudUnreachable: {
    en: 'The airCloud cloud does not answer, retrying later.',
    fr: 'Le cloud airCloud ne répond pas, nouvel essai plus tard.',
    de: 'Die airCloud-Cloud antwortet nicht, später erneut versuchen.',
    es: 'La nube de airCloud no responde, se reintentará más tarde.',
  },
  initFailed: {
    en: 'Initialization failed, check the integration logs.',
    fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
    de: 'Die Initialisierung ist fehlgeschlagen, siehe Logs der Integration.',
    es: 'La inicialización falló, consulte los registros de la integración.',
  },
  unknownDevice: {
    en: 'Unknown air conditioner or heat pump.',
    fr: 'Climatisation ou pompe à chaleur inconnue.',
    de: 'Unbekannte Klimaanlage oder Wärmepumpe.',
    es: 'Aire acondicionado o bomba de calor desconocidos.',
  },
};

/** Multi-language message for an error raised by the airCloud client. */
export function messageForError(err) {
  if (err?.code === 'not_configured') return MESSAGES.notConfigured;
  if (err?.code === 'auth') return MESSAGES.authFailed;
  return MESSAGES.cloudUnreachable;
}
