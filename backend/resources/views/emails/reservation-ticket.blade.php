<!doctype html>
<html lang="fr">
<body style="margin:0;background:#f3f6fb;font-family:Arial,sans-serif;color:#17243b;">
    <div style="max-width:620px;margin:30px auto;padding:28px;background:#fff;border-radius:12px;">
        <h1 style="margin-top:0;color:#315ce8;">Votre billet AgencyFlow</h1>
        <p>Bonjour {{ $reservation->customer->name }},</p>
        <p>Votre réservation <strong>{{ $reservation->code }}</strong> pour le trajet <strong>{{ $reservation->trip->origin }} → {{ $reservation->trip->destination }}</strong> est confirmée.</p>
        <p>Votre billet est joint à cet e-mail au format PDF. Conservez-le pour l’embarquement.</p>
        <p style="color:#6b778c;font-size:12px;">Si vous n’avez pas effectué cette réservation, contactez votre agence.</p>
    </div>
</body>
</html>
