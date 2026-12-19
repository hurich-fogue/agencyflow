<!doctype html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Billet {{ $reservation->code }}</title>
    <style>
        * { box-sizing: border-box; }
        body { margin: 0; padding: 34px; color: #17243b; font-family: DejaVu Sans, Arial, sans-serif; }
        .ticket { max-width: 760px; margin: auto; border: 2px solid #315ce8; border-radius: 14px; overflow: hidden; }
        .header { padding: 24px 28px; color: white; background: #315ce8; }
        .header h1 { margin: 0 0 4px; font-size: 24px; }
        .header p { margin: 0; font-size: 12px; }
        .content { padding: 26px 28px; }
        .route { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin-bottom: 22px; }
        .route strong { font-size: 20px; }
        .arrow { color: #315ce8; font-size: 24px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 24px; }
        .item { padding: 12px; border: 1px solid #dfe6f2; border-radius: 8px; }
        .item span { display: block; margin-bottom: 5px; color: #738198; font-size: 10px; text-transform: uppercase; }
        .item strong { font-size: 13px; }
        .footer { margin-top: 22px; padding-top: 16px; border-top: 1px dashed #cbd5e1; color: #738198; font-size: 10px; }
    </style>
</head>
<body>
<main class="ticket">
    <header class="header">
        <h1>{{ $reservation->agency->name ?? 'AgencyFlow' }}</h1>
        <p>Billet de voyage · Réservation {{ $reservation->code }}</p>
    </header>
    <section class="content">
        <div class="route">
            <strong>{{ $reservation->trip->origin }}</strong>
            <span class="arrow">→</span>
            <strong>{{ $reservation->trip->destination }}</strong>
        </div>
        <div class="grid">
            <div class="item"><span>Passager</span><strong>{{ $reservation->customer->name }}</strong></div>
            <div class="item"><span>Téléphone</span><strong>{{ $reservation->customer->phone }}</strong></div>
            <div class="item"><span>Date et heure</span><strong>{{ $reservation->trip->departure_at->locale('fr')->isoFormat('D MMMM YYYY à HH:mm') }}</strong></div>
            <div class="item"><span>Places</span><strong>{{ $reservation->seat_count }}</strong></div>
            <div class="item"><span>Montant</span><strong>{{ number_format($reservation->total_amount_xaf, 0, ',', ' ') }} FCFA</strong></div>
            <div class="item"><span>Numéro de billet</span><strong>{{ $reservation->tickets->first()->ticket_number ?? '—' }}</strong></div>
        </div>
        <div class="footer">
            Présentez ce billet à l’embarquement. Conservez une copie sur votre téléphone ou imprimez-le.
        </div>
    </section>
</main>
</body>
</html>
