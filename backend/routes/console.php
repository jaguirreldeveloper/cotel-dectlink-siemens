<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('servidumbre:actualizar-estados')->dailyAt('06:00');
Schedule::command('servidumbre:sync-tipo-cambio')->dailyAt('08:00');
