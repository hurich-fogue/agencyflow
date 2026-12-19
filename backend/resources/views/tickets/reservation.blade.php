<!doctype html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Billet {{ $reservation->code }}</title>
    <style>
        :root { --ink:#1c2430; --muted:#6b7686; --line:#d8dee6; --accent:#315ce8; --paid:#0e9f6e; }
        * { box-sizing:border-box; margin:0; }
        body { width:380px; margin:0 auto; color:var(--ink); background:#fff; font-family:"DejaVu Sans",Arial,sans-serif; }
        .ticket { width:380px; background:#fff; }
        .inner { padding:30px 28px 24px; }
        .head { text-align:center; border-bottom:2px dashed var(--line); padding-bottom:18px; }
        .logo { width:46px; height:46px; margin:0 auto 10px; border-radius:12px; background:linear-gradient(135deg,var(--accent),#4e78f0); color:#fff; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:19px; }
        .head h1 { font-size:19px; }
        .head p { margin-top:3px; color:var(--muted); font-size:11.5px; }
        .addr { margin-top:8px; color:var(--muted); font-size:10.5px; line-height:1.5; }
        .stamp { display:inline-block; margin-top:14px; border:2px solid var(--paid); border-radius:6px; padding:5px 18px; color:var(--paid); font-size:12px; font-weight:800; letter-spacing:2.5px; text-transform:uppercase; }
        .meta { padding:16px 2px; border-bottom:2px dashed var(--line); font-size:12.5px; }
        .row { display:flex; justify-content:space-between; gap:12px; padding:4px 0; }
        .row span { color:var(--muted); }
        .row b { text-align:right; font-weight:600; }
        .items { padding:14px 2px; border-bottom:2px dashed var(--line); }
        .item { padding:8px 0; }
        .top { display:flex; justify-content:space-between; gap:12px; font-size:13px; font-weight:600; }
        .sub { margin-top:2px; color:var(--muted); font-size:11.5px; }
        .totals { padding:14px 2px 6px; font-size:13px; }
        .totals .grand { margin-top:8px; padding-top:10px; border-top:1px solid var(--line); color:var(--ink); font-size:17px; font-weight:800; }
        .totals .grand .amount { color:var(--accent); }
        .paid-with { padding:8px 2px 4px; text-align:center; color:var(--muted); font-size:12px; }
        .paid-with b { color:var(--ink); }
        .qr { margin-top:16px; padding-top:16px; border-top:2px dashed var(--line); text-align:center; }
        .qr img { width:120px; height:120px; border:2px dashed #b8c4d4; border-radius:8px; padding:10px; }
        .qr p { margin-top:8px; color:var(--muted); font-size:10px; line-height:1.5; }
        .thanks { padding:18px 0 4px; text-align:center; color:var(--muted); font-size:12px; }
        .thanks b { color:var(--ink); }
    </style>
</head>
<body>
<div class="ticket"><div class="inner">
    <div class="head">
        <div class="logo">A</div>
        <h1>AgencyFlow</h1>
        <p>{{ $reservation->agency->name ?? 'Gestion des agences de transport' }}</p>
        <div class="addr">{{ $reservation->agency->city ?? '' }}{{ $reservation->agency->phone ? ' — '.$reservation->agency->phone : '' }}</div>
        <div class="stamp">Payé</div>
    </div>

    <div class="meta">
        <div class="row"><span>Réservation</span><b>{{ $reservation->code }}</b></div>
        <div class="row"><span>Billet</span><b>{{ $reservation->tickets->first()->ticket_number ?? '—' }}</b></div>
        <div class="row"><span>Voyage</span><b>{{ $reservation->trip->origin }} → {{ $reservation->trip->destination }}</b></div>
        <div class="row"><span>Départ</span><b>{{ $reservation->trip->departure_at->locale('fr')->isoFormat('D/MM/YYYY à HH:mm') }}</b></div>
        <div class="row"><span>Client</span><b>{{ $reservation->customer->name }}</b></div>
        <div class="row"><span>Siège</span><b>{{ $reservation->seat_number ?: $reservation->seat_count }}</b></div>
        @if($reservation->parcel)
            <div class="row"><span>Colis</span><b>{{ $reservation->parcel->tracking_number }}</b></div>
        @endif
    </div>

    <div class="items">
        <div class="item">
            <div class="top"><span>Billet {{ $reservation->trip->origin }} → {{ $reservation->trip->destination }}</span><span>{{ number_format($reservation->total_amount_xaf, 0, ',', ' ') }} FCFA</span></div>
            <div class="sub">{{ $reservation->seat_count }} place(s) · {{ $reservation->trip->ticket_price_xaf ? number_format($reservation->trip->ticket_price_xaf, 0, ',', ' ').' FCFA / place' : '' }}</div>
        </div>
        @if($reservation->parcel)
            <div class="item">
                <div class="top"><span>Colis {{ $reservation->parcel->tracking_number }}</span><span>{{ number_format($reservation->parcel->price_xaf, 0, ',', ' ') }} FCFA</span></div>
                <div class="sub">{{ $reservation->parcel->description ?: 'Colis associé à la réservation' }}</div>
            </div>
        @endif
    </div>

    <div class="totals">
        <div class="row grand"><span>TOTAL PAYÉ</span><span class="amount">{{ number_format($reservation->total_amount_xaf + ($reservation->parcel?->price_xaf ?? 0), 0, ',', ' ') }} FCFA</span></div>
    </div>
    <div class="paid-with">Réglé par AgencyFlow</div>

    <div class="qr">
        <img src="{{ $qrDataUri }}" alt="QR code du billet">
        <p>Scannez pour retrouver la réservation, le siège,<br>le client et le colis associé.</p>
    </div>

    <div class="thanks">
        Ce ticket fait foi de paiement.<br>
        Merci de votre confiance — <b>AgencyFlow</b>
    </div>
</div></div>
</body>
</html>
