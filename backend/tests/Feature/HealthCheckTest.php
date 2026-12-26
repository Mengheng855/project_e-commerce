<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class HealthCheckTest extends TestCase
{
    public function test_health_check_does_not_open_a_database_connection(): void
    {
        config(['database.default' => 'unconfigured']);

        $this->get('/up')->assertOk();
        $this->assertSame([], DB::getConnections());
    }
}
