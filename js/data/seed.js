export const seedData = {
  vehicles: [
    {
      id: 1,
      alias: 'Corolla familiar',
      brand: 'Toyota',
      model: 'Corolla',
      year: 2020,
      plate: 'ABC123',
      type: 'Sedán',
      fuelType: 'Gasolina',
      currentOdometer: 71200,
      notes: 'Vehículo de ejemplo',
      active: true
    },
    {
      id: 2,
      alias: 'Civic diario',
      brand: 'Honda',
      model: 'Civic',
      year: 2018,
      plate: 'DEF456',
      type: 'Sedán',
      fuelType: 'Gasolina',
      currentOdometer: 93400,
      notes: '',
      active: true
    }
  ],
  services: [
    {
      id: 1,
      vehicleId: 1,
      type: 'maintenance',
      category: 'Mantenimiento preventivo',
      status: 'completed',
      date: '2026-03-15T10:00:00.000Z',
      odometer: 70000,
      workshop: 'Taller Central',
      laborCost: 25,
      description: 'Servicio periódico',
      tasks: [{ name: 'Cambio de aceite', cost: 15, notes: 'Aceite sintético' }],
      partIds: [1],
      totalCost: 55,
      notes: ''
    },
    {
      id: 2,
      vehicleId: 2,
      type: 'repair',
      category: 'Frenos',
      status: 'pending',
      date: '2026-07-10T09:00:00.000Z',
      odometer: 93400,
      workshop: '',
      laborCost: 0,
      description: 'Revisar ruido al frenar',
      tasks: [{ name: 'Inspeccionar frenos', cost: 0, notes: '' }],
      partIds: [],
      totalCost: 0,
      notes: ''
    }
  ],
  parts: [
    {
      id: 1,
      vehicleId: 1,
      name: 'Filtro de aceite',
      category: 'Filtros',
      date: '2026-03-15',
      quantity: 1,
      unitCost: 15,
      totalCost: 15,
      brand: 'Toyota',
      partNumber: 'TOY-OF-001',
      supplier: 'Repuestos Central'
    },
    {
      id: 2,
      vehicleId: 2,
      name: 'Pastillas de freno delanteras',
      category: 'Frenos',
      date: '2026-06-20',
      quantity: 1,
      unitCost: 45,
      totalCost: 45,
      brand: 'Bosch',
      partNumber: 'BSH-BP-204',
      supplier: 'Auto Repuestos'
    }
  ],
  fuelLogs: [
    {
      id: 1,
      vehicleId: 1,
      date: '2026-01-10',
      odometer: 68500,
      liters: 38,
      pricePerLiter: 1.2,
      totalCost: 45.6,
      fullTank: true
    },
    {
      id: 2,
      vehicleId: 1,
      date: '2026-02-14',
      odometer: 69250,
      liters: 20,
      pricePerLiter: 1.2,
      totalCost: 24,
      fullTank: false
    },
    {
      id: 3,
      vehicleId: 1,
      date: '2026-03-15',
      odometer: 70000,
      liters: 35,
      pricePerLiter: 1.2,
      totalCost: 42,
      fullTank: true
    },
    {
      id: 4,
      vehicleId: 2,
      date: '2026-03-05',
      odometer: 91500,
      liters: 42,
      pricePerLiter: 1.25,
      totalCost: 52.5,
      fullTank: true
    },
    {
      id: 5,
      vehicleId: 2,
      date: '2026-04-02',
      odometer: 92500,
      liters: 38,
      pricePerLiter: 1.25,
      totalCost: 47.5,
      fullTank: true
    }
  ]
};
