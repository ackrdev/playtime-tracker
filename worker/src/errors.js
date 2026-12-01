// Erreur « attendue » (profil privé, pseudo introuvable…) renvoyée telle quelle au site.
export class SourceError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
