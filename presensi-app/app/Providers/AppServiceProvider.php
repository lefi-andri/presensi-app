<?php

namespace App\Providers;

use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Vite::prefetch(concurrency: 3);

        foreach ([Login::class => 'login', Logout::class => 'logout'] as $eventClass => $description) {
            Event::listen($eventClass, function ($event) use ($description) {
                if ($event->user) {
                    activity('authentication')
                        ->causedBy($event->user)
                        ->performedOn($event->user)
                        ->event($description)
                        ->log($description);
                }
            });
        }
    }
}
