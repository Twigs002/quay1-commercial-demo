// js/data.js — seed dataset for the Q1 Commercial demo.
// Realistic Cape Town commercial/industrial portfolio (Quay 1 International Realty).
// Referential integrity: every unit.tenantId -> tenants[], every building.ownerIds -> owners[],
// every deal.buildingId -> buildings[]. See CONTRACT.md for the shape.
(function () {
  window.Q1 = window.Q1 || {};

  window.Q1.data = {
    buildings: [
      // ---- REAL ANCHORS (b1–b6) --------------------------------------------
      {
        id: "b1",
        name: "31 Boundary Road",
        address: "31 Boundary Road",
        suburb: "Century City",
        city: "Cape Town",
        lat: -33.892237, lng: 18.517434,
        erfNo: "5029",
        erfSize: 4071,
        gla: 3234,
        zoning: "GB3",
        propertyType: "Freehold",
        status: "for_sale",
        ownerIds: ["o1"],
        photos: [],
        notes: [
          { broker: "Matt", date: "2026-10-02", text: "Leo confirmed open to an investment sale, Intec lease in place until Feb 2027. Asking circa R24m." },
          { broker: "Matt", date: "2026-11-20", text: "Follow up with Michael Thurley re: rates clearance docs before we market.", followUp: true }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 3234,
            amps: 400,
            unitType: "Office",
            status: "let",
            grossRentalPerSqm: 85,
            salePrice: null,
            parkingBays: 60,
            tenantId: "t8",
            lease: { start: "2024-03-01", expiry: "2027-02-28" }
          }
        ]
      },
      {
        id: "b2",
        name: "1 Senna Road",
        address: "1 Senna Road",
        suburb: "Killarney Gardens",
        city: "Cape Town",
        lat: -33.826858, lng: 18.532838,
        erfNo: "35121",
        erfSize: 2028,
        gla: 1800,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "let",
        ownerIds: ["o6"],
        photos: [],
        notes: [
          { broker: "Jesse", date: "2026-08-14", text: "Renewal signed with Ramcomcape, escalation 8%." }
        ],
        units: [
          {
            unitNo: "D",
            sizeSqm: 335,
            amps: 200,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 56,
            salePrice: null,
            parkingBays: 4,
            tenantId: "t5",
            lease: { start: "2023-05-01", expiry: "2027-04-30" }
          }
        ]
      },
      {
        id: "b3",
        name: "46 & 48 Killarney Avenue",
        address: "46 & 48 Killarney Avenue",
        suburb: "Killarney Gardens",
        city: "Cape Town",
        lat: -33.826729, lng: 18.537349,
        erfNo: "2433",
        erfSize: 2509,
        gla: 800,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "for_sale",
        ownerIds: ["o2"],
        photos: [],
        notes: [
          { broker: "Dino", date: "2026-09-20", text: "Abilio keen to sell, owner-occupied, vacant occupation on transfer. Asking R6.5m." },
          { broker: "Dino", date: "2026-11-15", text: "Second viewing booked, buyer wants 3-phase confirmation.", followUp: true }
        ],
        units: [
          {
            unitNo: "1",
            sizeSqm: 800,
            amps: 315,
            unitType: "Industrial",
            status: "owner_occupied",
            grossRentalPerSqm: null,
            salePrice: 6500000,
            parkingBays: 8,
            tenantId: null,
            lease: null
          }
        ]
      },
      {
        id: "b4",
        name: "4 Fifth Street",
        address: "4 Fifth Street",
        suburb: "Montague Gardens",
        city: "Cape Town",
        lat: -33.862695, lng: 18.517646,
        erfNo: "1538",
        erfSize: 2040,
        gla: 1600,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "let",
        ownerIds: ["o3"],
        photos: [],
        notes: [
          { broker: "Gavin", date: "2026-07-11", text: "Loi happy with Good Hope as tenant, long lease, not selling." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 1600,
            amps: 500,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 58,
            salePrice: null,
            parkingBays: 10,
            tenantId: "t3",
            lease: { start: "2025-01-01", expiry: "2028-12-31" }
          }
        ]
      },
      {
        id: "b5",
        name: "10 Fourth Street (Premier Park)",
        address: "10 Fourth Street, Premier Park",
        suburb: "Montague Gardens",
        city: "Cape Town",
        lat: -33.858103, lng: 18.518501,
        erfNo: "1475",
        erfSize: 2040,
        gla: 1240,
        zoning: "GI1",
        propertyType: "Sectional Title",
        status: "let",
        ownerIds: ["o4"],
        photos: [],
        notes: [
          { broker: "Dino", date: "2026-10-18", text: "Etienne confirmed Unit 2 coming available, asked us to mandate on the letting.", followUp: true }
        ],
        units: [
          {
            unitNo: "1",
            sizeSqm: 345,
            amps: 250,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 55,
            salePrice: null,
            parkingBays: 3,
            tenantId: "t2",
            lease: { start: "2024-06-01", expiry: "2027-05-31" }
          },
          {
            unitNo: "2",
            sizeSqm: 420,
            amps: 200,
            unitType: "Warehouse",
            status: "available",
            grossRentalPerSqm: 52,
            salePrice: null,
            parkingBays: 4,
            tenantId: null,
            lease: null
          },
          {
            unitNo: "3",
            sizeSqm: 300,
            amps: 250,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 57,
            salePrice: null,
            parkingBays: 3,
            tenantId: "t6",
            lease: { start: "2025-03-01", expiry: "2028-02-28" }
          }
        ]
      },
      {
        id: "b6",
        name: "20 Railway Road",
        address: "20 Railway Road",
        suburb: "Montague Gardens",
        city: "Cape Town",
        lat: -33.861000, lng: 18.520500,
        erfNo: "1902",
        erfSize: 1800,
        gla: 1500,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "available",
        ownerIds: ["o7"],
        photos: [],
        notes: [
          { broker: "Gavin", date: "2026-11-10", text: "Rapid 3D JV / Kemtek vacating end of month. High-power unit, 630 amps — good for a steel or fabrication tenant." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 1500,
            amps: 630,
            unitType: "Industrial",
            status: "available",
            grossRentalPerSqm: 62,
            salePrice: null,
            parkingBays: 8,
            tenantId: null,
            lease: null
          }
        ]
      },

      // ---- EXPANDED PORTFOLIO (b7–b18) -------------------------------------
      {
        id: "b7",
        name: "7 Section Street",
        address: "7 Section Street",
        suburb: "Montague Gardens",
        city: "Cape Town",
        lat: -33.863900, lng: 18.522100,
        erfNo: "1620",
        erfSize: 1900,
        gla: 1200,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "let",
        ownerIds: ["o5"],
        photos: [],
        notes: [
          { broker: "Matt", date: "2026-06-22", text: "Growthpoint-held, Metro Logistics mid-term, renewal conversation due 2027." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 1200,
            amps: 400,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 60,
            salePrice: null,
            parkingBays: 8,
            tenantId: "t12",
            lease: { start: "2024-09-01", expiry: "2027-08-31" }
          }
        ]
      },
      {
        id: "b8",
        name: "15 Prestige Drive",
        address: "15 Prestige Drive",
        suburb: "Montague Gardens",
        city: "Cape Town",
        lat: -33.857400, lng: 18.515900,
        erfNo: "1711",
        erfSize: 2800,
        gla: 2200,
        zoning: "GI2",
        propertyType: "Freehold",
        status: "available",
        ownerIds: ["o8"],
        photos: [],
        notes: [
          { broker: "Jesse", date: "2026-11-08", text: "Large clear-span warehouse, dock levellers, immediately available. Pushing it to the Truffle requirement." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 2200,
            amps: 500,
            unitType: "Warehouse",
            status: "available",
            grossRentalPerSqm: 65,
            salePrice: null,
            parkingBays: 14,
            tenantId: null,
            lease: null
          }
        ]
      },
      {
        id: "b9",
        name: "12 Freedom Way",
        address: "12 Freedom Way",
        suburb: "Killarney Gardens",
        city: "Cape Town",
        lat: -33.829500, lng: 18.534700,
        erfNo: "35240",
        erfSize: 1500,
        gla: 950,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "let",
        ownerIds: ["o5"],
        photos: [],
        notes: [
          { broker: "Dino", date: "2026-11-25", text: "Truffle Asset Mng lease expiring Jan 2027 — they may downsize or relocate. Chase renewal intent.", followUp: true }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 950,
            amps: 315,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 58,
            salePrice: null,
            parkingBays: 6,
            tenantId: "t1",
            lease: { start: "2023-02-01", expiry: "2027-01-31" }
          }
        ]
      },
      {
        id: "b10",
        name: "8 Century Boulevard",
        address: "8 Century Boulevard",
        suburb: "Century City",
        city: "Cape Town",
        lat: -33.890400, lng: 18.512600,
        erfNo: "5112",
        erfSize: 2600,
        gla: 1800,
        zoning: "GB3",
        propertyType: "Sectional Title",
        status: "for_sale",
        ownerIds: ["o5"],
        photos: [],
        notes: [
          { broker: "Gavin", date: "2026-11-05", text: "Growthpoint disposing of this office block, vacant. Priced to move at R11.5m." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 1800,
            amps: 250,
            unitType: "Office",
            status: "for_sale",
            grossRentalPerSqm: null,
            salePrice: 11500000,
            parkingBays: 36,
            tenantId: null,
            lease: null
          }
        ]
      },
      {
        id: "b11",
        name: "22 Gunners Circle",
        address: "22 Gunners Circle",
        suburb: "Epping",
        city: "Cape Town",
        lat: -33.931200, lng: 18.548900,
        erfNo: "104220",
        erfSize: 3600,
        gla: 2800,
        zoning: "GI2",
        propertyType: "Freehold",
        status: "let",
        ownerIds: ["o9"],
        photos: [],
        notes: [
          { broker: "Matt", date: "2026-05-30", text: "Kemtek anchor tenant, heavy power (800 amps), long lease to 2029. Rock solid." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 2800,
            amps: 800,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 48,
            salePrice: null,
            parkingBays: 18,
            tenantId: "t9",
            lease: { start: "2022-05-01", expiry: "2029-04-30" }
          }
        ]
      },
      {
        id: "b12",
        name: "5 Bofors Circle",
        address: "5 Bofors Circle",
        suburb: "Epping",
        city: "Cape Town",
        lat: -33.928700, lng: 18.552300,
        erfNo: "104311",
        erfSize: 2100,
        gla: 1600,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "available",
        ownerIds: ["o9"],
        photos: [],
        notes: [
          { broker: "Jesse", date: "2026-11-28", text: "Just came available, React Training enquiry sent through. Good roller-door access." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 1600,
            amps: 400,
            unitType: "Warehouse",
            status: "available",
            grossRentalPerSqm: 50,
            salePrice: null,
            parkingBays: 10,
            tenantId: null,
            lease: null
          }
        ]
      },
      {
        id: "b13",
        name: "18 Viking Way",
        address: "18 Viking Way",
        suburb: "Airport Industria",
        city: "Cape Town",
        lat: -33.969800, lng: 18.579400,
        erfNo: "200145",
        erfSize: 4500,
        gla: 3500,
        zoning: "GI2",
        propertyType: "Freehold",
        status: "let",
        ownerIds: ["o10"],
        photos: [],
        notes: [
          { broker: "Dino", date: "2026-04-17", text: "Atlantic Steel Works in on a 4-year lease, 630 amps, cranes installed." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 3500,
            amps: 630,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 52,
            salePrice: null,
            parkingBays: 20,
            tenantId: "t11",
            lease: { start: "2024-02-01", expiry: "2028-01-31" }
          }
        ]
      },
      {
        id: "b14",
        name: "6 Tedstone Road",
        address: "6 Tedstone Road",
        suburb: "Airport Industria",
        city: "Cape Town",
        lat: -33.972500, lng: 18.583100,
        erfNo: "200318",
        erfSize: 5400,
        gla: 4200,
        zoning: "GI2",
        propertyType: "Freehold",
        status: "for_sale",
        ownerIds: ["o10"],
        photos: [],
        notes: [
          { broker: "Matt", date: "2026-11-25", text: "Owner testing the market at R9.8m, vacant warehouse, great yard. Qualified buyer circling.", followUp: true }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 4200,
            amps: 500,
            unitType: "Warehouse",
            status: "for_sale",
            grossRentalPerSqm: null,
            salePrice: 9800000,
            parkingBays: 22,
            tenantId: null,
            lease: null
          }
        ]
      },
      {
        id: "b15",
        name: "33 Voortrekker Road",
        address: "33 Voortrekker Road",
        suburb: "Maitland",
        city: "Cape Town",
        lat: -33.921400, lng: 18.498700,
        erfNo: "88120",
        erfSize: 1400,
        gla: 1100,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "let",
        ownerIds: ["o11"],
        photos: [],
        notes: [
          { broker: "Gavin", date: "2026-07-09", text: "Built It Corner trading well, renewed to 2028. Older building but good frontage." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 1100,
            amps: 315,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 45,
            salePrice: null,
            parkingBays: 6,
            tenantId: "t4",
            lease: { start: "2025-07-01", expiry: "2028-06-30" }
          }
        ]
      },
      {
        id: "b16",
        name: "14 Mackintosh Street",
        address: "14 Mackintosh Street",
        suburb: "Parow Industria",
        city: "Cape Town",
        lat: -33.901800, lng: 18.591600,
        erfNo: "66204",
        erfSize: 1200,
        gla: 900,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "let",
        ownerIds: ["o12"],
        photos: [],
        notes: [
          { broker: "Jesse", date: "2026-10-03", text: "React Training leasing the whole unit, lease to Oct 2027 — flag for renewal next year." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 900,
            amps: 200,
            unitType: "Industrial",
            status: "let",
            grossRentalPerSqm: 47,
            salePrice: null,
            parkingBays: 5,
            tenantId: "t7",
            lease: { start: "2024-11-01", expiry: "2027-10-31" }
          }
        ]
      },
      {
        id: "b17",
        name: "27 Fabriek Street",
        address: "27 Fabriek Street",
        suburb: "Parow Industria",
        city: "Cape Town",
        lat: -33.904300, lng: 18.588200,
        erfNo: "66330",
        erfSize: 1800,
        gla: 1400,
        zoning: "GI1",
        propertyType: "Freehold",
        status: "available",
        ownerIds: ["o12"],
        photos: [],
        notes: [
          { broker: "Dino", date: "2026-11-15", text: "Vacant warehouse, landlord open to a good covenant. Folami looking in this node too." }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 1400,
            amps: 400,
            unitType: "Warehouse",
            status: "available",
            grossRentalPerSqm: 49,
            salePrice: null,
            parkingBays: 8,
            tenantId: null,
            lease: null
          }
        ]
      },
      {
        id: "b18",
        name: "4 Brackengate Boulevard",
        address: "4 Brackengate Boulevard",
        suburb: "Brackenfell",
        city: "Cape Town",
        lat: -33.871900, lng: 18.701400,
        erfNo: "14820",
        erfSize: 3000,
        gla: 2000,
        zoning: "GI2",
        propertyType: "Freehold",
        status: "for_sale",
        ownerIds: ["o13"],
        photos: [],
        notes: [
          { broker: "Matt", date: "2026-07-30", text: "Modern Brackengate unit, 630 amps, offer on the table at R12.5m — awaiting bank approval.", followUp: true }
        ],
        units: [
          {
            unitNo: "A",
            sizeSqm: 2000,
            amps: 630,
            unitType: "Warehouse",
            status: "for_sale",
            grossRentalPerSqm: null,
            salePrice: 13500000,
            parkingBays: 12,
            tenantId: null,
            lease: null
          }
        ]
      }
    ],

    owners: [
      { id: "o1", companyName: "Lococo4 Pty Ltd", entityName: "Lococo4 Pty Ltd", contact: "Leo Chetty / Michael Thurley", tel: "", cell: "083 231 6055 / 072 125 1210", email: "" },
      { id: "o2", companyName: "Chaeric Prop Pty Ltd", entityName: "Frazzitta Property Holdings", contact: "Abilio Frazzitta", tel: "021 551 4809", cell: "083 456 2880", email: "" },
      { id: "o3", companyName: "Loi Giovanni", entityName: "Loi Giovanni", contact: "Loi Giovanni", tel: "", cell: "082 448 1190", email: "" },
      { id: "o4", companyName: "Tailormade Properties", entityName: "Chesterwood Inv 75 CC", contact: "Etienne de Beer", tel: "021 551 5525", cell: "082 771 9966", email: "hannes@cwinvest.co.za" },
      { id: "o5", companyName: "Growthpoint Properties", entityName: "Growthpoint Properties Ltd", contact: "Sandra Naidoo", tel: "021 412 0600", cell: "083 650 2214", email: "sandra.naidoo@growthpoint.co.za" },
      { id: "o6", companyName: "Senna Road Holdings CC", entityName: "Senna Road Holdings CC", contact: "Pieter Malan", tel: "021 556 7720", cell: "082 902 3341", email: "pieter@sennaroad.co.za" },
      { id: "o7", companyName: "Rapid Industrial Trust", entityName: "Rapid Industrial Trust", contact: "Johan van der Merwe", tel: "", cell: "083 775 4408", email: "johan@rapidtrust.co.za" },
      { id: "o8", companyName: "Montclaire Investments", entityName: "Montclaire Investments (Pty) Ltd", contact: "Yusuf Ebrahim", tel: "021 510 3380", cell: "082 557 1196", email: "yusuf@montclaire.co.za" },
      { id: "o9", companyName: "Epping Park Properties", entityName: "Epping Park Properties (Pty) Ltd", contact: "Dawid Botha", tel: "021 534 1100", cell: "083 441 7725", email: "dawid@eppingpark.co.za" },
      { id: "o10", companyName: "Airport Logistics Park (Pty) Ltd", entityName: "Airport Logistics Park (Pty) Ltd", contact: "Nadia Isaacs", tel: "021 386 2240", cell: "082 330 6619", email: "nadia@airportlogistics.co.za" },
      { id: "o11", companyName: "Maitland Mills CC", entityName: "Maitland Mills CC", contact: "Grant Peters", tel: "021 510 8890", cell: "083 206 4471", email: "grant@maitlandmills.co.za" },
      { id: "o12", companyName: "Parow Industrial Holdings", entityName: "Parow Industrial Holdings (Pty) Ltd", contact: "Riaan Steyn", tel: "021 931 5560", cell: "082 884 7703", email: "riaan@parowind.co.za" },
      { id: "o13", companyName: "Brackengate Developments", entityName: "Brackengate Developments (Pty) Ltd", contact: "Lerato Mokoena", tel: "021 982 4410", cell: "083 559 2208", email: "lerato@brackengate.co.za" },
      { id: "o14", companyName: "Peninsula Asset Managers", entityName: "Peninsula Asset Managers (Pty) Ltd", contact: "Craig Adams", tel: "021 418 7730", cell: "082 715 9043", email: "craig@peninsulaam.co.za" }
    ],

    tenants: [
      { id: "t1", name: "Truffle Asset Mng", contact: "Hannah Liebenberg", cell: "082 441 7780", email: "hannah@truffleasset.co.za" },
      { id: "t2", name: "Ubunye Uniforms", contact: "Nomsa Dlamini", cell: "083 227 1194", email: "nomsa@ubunyeuniforms.co.za" },
      { id: "t3", name: "Good Hope Construction", contact: "Andre Fourie", cell: "082 556 3309", email: "andre@goodhopeconstruction.co.za" },
      { id: "t4", name: "Built It Corner", contact: "Faizel Allie", cell: "083 610 7725", email: "faizel@builtitcorner.co.za" },
      { id: "t5", name: "Ramcomcape", contact: "Deon Koopman", cell: "082 338 1150", email: "deon@ramcomcape.co.za" },
      { id: "t6", name: "Folami", contact: "Tunde Adeyemi", cell: "083 902 4417", email: "tunde@folami.co.za" },
      { id: "t7", name: "React Training", contact: "Megan Stevens", cell: "082 774 6630", email: "megan@reacttraining.co.za" },
      { id: "t8", name: "Intec", contact: "Shaun Petersen", cell: "083 445 2201", email: "shaun@intec.co.za" },
      { id: "t9", name: "Kemtek", contact: "Werner Smit", cell: "082 660 5518", email: "werner@kemtek.co.za" },
      { id: "t10", name: "Cape Fittings", contact: "Imraan Davids", cell: "083 221 7749", email: "imraan@capefittings.co.za" },
      { id: "t11", name: "Atlantic Steel Works", contact: "Brendon Carelse", cell: "082 509 3317", email: "brendon@atlanticsteel.co.za" },
      { id: "t12", name: "Metro Logistics", contact: "Kyle Abrahams", cell: "083 338 9025", email: "kyle@metrologistics.co.za" }
    ],

    deals: [
      { id: "d1", broker: "Matt", buildingId: "b1", type: "sale", value: 7200000, date: "2026-10-05", stage: "offer" },
      { id: "d2", broker: "Dino", buildingId: "b3", type: "sale", value: 6500000, date: "2026-09-20", stage: "viewing" },
      { id: "d3", broker: "Gavin", buildingId: "b6", type: "lease", value: 180000, date: "2026-11-10", stage: "viewing" },
      { id: "d4", broker: "Jesse", buildingId: "b2", type: "lease", value: 225120, date: "2026-08-15", stage: "signed" },
      { id: "d5", broker: "Matt", buildingId: "b14", type: "sale", value: 9800000, date: "2026-11-25", stage: "lead" },
      { id: "d6", broker: "Dino", buildingId: "b5", type: "lease", value: 228000, date: "2026-10-18", stage: "signed" },
      { id: "d7", broker: "Gavin", buildingId: "b10", type: "sale", value: 11500000, date: "2026-11-05", stage: "viewing" },
      { id: "d8", broker: "Jesse", buildingId: "b12", type: "lease", value: 156000, date: "2026-11-28", stage: "lead" },
      { id: "d9", broker: "Matt", buildingId: "b18", type: "sale", value: 12500000, date: "2026-07-30", stage: "offer" },
      { id: "d10", broker: "Dino", buildingId: "b17", type: "lease", value: 342000, date: "2026-11-15", stage: "viewing" }
    ]
  };
})();
