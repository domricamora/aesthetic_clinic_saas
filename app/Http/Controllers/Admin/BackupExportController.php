<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Client;
use App\Models\Product;
use App\Support\Xlsx;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class BackupExportController extends Controller
{
    /**
     * Download clients as XLSX.
     */
    public function clients(Request $request): Response
    {
        $clients = Client::orderBy('id')->get();
        $rows = $clients->map(fn (Client $c) => [
            $c->id,
            $c->first_name,
            $c->last_name,
            $c->email,
            $c->phone,
            $c->birthdate?->toDateString(),
            $c->gender,
            $c->address,
            $c->is_vip ? 'Yes' : 'No',
            $c->points,
            $c->marketing_consent ? 'Yes' : 'No',
            $c->created_at?->toDateString(),
        ])->all();

        $xlsx = Xlsx::build([[
            'name' => 'Clients',
            'headers' => ['ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Birthdate', 'Gender', 'Address', 'VIP', 'Points', 'Marketing Consent', 'Created At'],
            'rows' => $rows,
        ]]);

        return response($xlsx, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="clients-'.now()->toDateString().'.xlsx"',
        ]);
    }

    /**
     * Download appointments as XLSX.
     */
    public function appointments(Request $request): Response
    {
        $appointments = Appointment::with(['lead:id,first_name,last_name,phone', 'treatment:id,name', 'specialist:id,name', 'branch:id,name'])
            ->orderBy('starts_at')
            ->get();

        $rows = $appointments->map(fn (Appointment $a) => [
            $a->id,
            $a->reference,
            $a->lead?->fullName(),
            $a->lead?->phone,
            $a->treatment?->name ?? $a->service_name,
            $a->specialist?->name,
            $a->branch?->name,
            $a->starts_at?->toDateTimeString(),
            $a->ends_at?->toDateTimeString(),
            $a->status,
            $a->notes,
        ])->all();

        $xlsx = Xlsx::build([[
            'name' => 'Appointments',
            'headers' => ['ID', 'Reference', 'Client', 'Phone', 'Treatment', 'Specialist', 'Branch', 'Starts At', 'Ends At', 'Status', 'Notes'],
            'rows' => $rows,
        ]]);

        return response($xlsx, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="appointments-'.now()->toDateString().'.xlsx"',
        ]);
    }

    /**
     * Download products and inventory as XLSX.
     */
    public function inventory(Request $request): Response
    {
        $products = Product::with('stocks')->orderBy('id')->get();

        $rows = $products->map(fn (Product $p) => [
            $p->id,
            $p->name,
            $p->price,
            $p->cost,
            $p->stocks->sum('quantity'),
            $p->is_active ? 'Yes' : 'No',
            $p->created_at?->toDateString(),
        ])->all();

        $xlsx = Xlsx::build([[
            'name' => 'Products & Inventory',
            'headers' => ['ID', 'Name', 'Price', 'Cost', 'Stock Quantity', 'Active', 'Created At'],
            'rows' => $rows,
        ]]);

        return response($xlsx, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="inventory-'.now()->toDateString().'.xlsx"',
        ]);
    }
}
