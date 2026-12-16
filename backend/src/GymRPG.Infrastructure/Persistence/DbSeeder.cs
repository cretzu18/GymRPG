using System.Text.Json;
using GymRPG.Application.Interfaces;
using GymRPG.Domain.Entities;
using GymRPG.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace GymRPG.Infrastructure.Persistence;

public class DbSeeder
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasherService _passwordHasher;

    public DbSeeder(AppDbContext db, IPasswordHasherService passwordHasher)
    {
        _db = db;
        _passwordHasher = passwordHasher;
    }

    public async Task SeedAsync(CancellationToken ct = default)
    {
        if (await _db.MuscleGroups.AnyAsync(ct))
            return;

        await using var transaction = await _db.Database.BeginTransactionAsync(ct);
        try
        {
            // 1. Nomenclator MuscleGroups (1..6)
            var muscleGroups = new List<MuscleGroup>
            {
                new() { Id = 1, Code = "CHEST", Name = "Piept", SvgZoneCode = "chest" },
                new() { Id = 2, Code = "BACK", Name = "Spate", SvgZoneCode = "back" },
                new() { Id = 3, Code = "LEGS", Name = "Picioare", SvgZoneCode = "legs" },
                new() { Id = 4, Code = "SHOULDERS", Name = "Umeri", SvgZoneCode = "shoulders" },
                new() { Id = 5, Code = "ARMS", Name = "Brațe", SvgZoneCode = "arms" },
                new() { Id = 6, Code = "ABS", Name = "Abdomen", SvgZoneCode = "abs" }
            };
            await _db.MuscleGroups.AddRangeAsync(muscleGroups, ct);
            await _db.SaveChangesAsync(ct);

            // 2. Catalog Exercises (24 exerciții biomecanice pe toate cele 6 grupe)
            Exercise CreateEx(string name, string desc, double ci, int restSec, bool isTimed, string svgKey, int primaryMg, params int[] secondaryMgs)
            {
                var ex = new Exercise
                {
                    Id = Guid.NewGuid(),
                    Name = name,
                    Description = desc,
                    EffortCoeff = ci,
                    DefaultRestSec = restSec,
                    IsTimed = isTimed,
                    SvgMapKey = svgKey,
                    IsActive = true
                };
                ex.ExerciseMuscleGroups.Add(new ExerciseMuscleGroup { ExerciseId = ex.Id, MuscleGroupId = primaryMg, IsPrimary = true });
                foreach (var sec in secondaryMgs)
                    ex.ExerciseMuscleGroups.Add(new ExerciseMuscleGroup { ExerciseId = ex.Id, MuscleGroupId = sec, IsPrimary = false });
                return ex;
            }

            // Piept (1)
            var benchPress = CreateEx("Împins cu bara la bancă orizontală", "Exercițiu compus de bază pentru pectoralul mijlociu.", 1.25, 90, false, "chest_barbell", 1, 4, 5);
            var inclineDbPress = CreateEx("Împins cu gantere la bancă înclinată", "Vizează partea superioară a pieptului și deltoidul anterior.", 1.15, 75, false, "chest_incline", 1, 4, 5);
            var chestPressMachine = CreateEx("Împins la aparat (Chest Press)", "Alternativă stabilă la aparat atunci când banca cu bară este ocupată.", 1.05, 75, false, "chest_machine", 1, 4, 5);
            var pecDeck = CreateEx("Fluturări la aparat (Pec Deck)", "Izolare pentru pectoral cu tensiune constantă.", 0.95, 60, false, "chest_fly", 1, 4);
            var chestDips = CreateEx("Flotări la paralele (Chest Dips)", "Exercițiu compus cu greutatea corpului pentru piept inferior și triceps.", 1.25, 90, false, "chest_dips", 1, 5, 4);

            // Spate (2)
            var pullUps = CreateEx("Tracțiuni la bară", "Exercițiu compus fundamental pentru lățimea spatelui.", 1.35, 90, false, "back_pullup", 2, 5);
            var barbellRow = CreateEx("Ramat cu bara (Barbell Row)", "Dezvoltă grosimea spatelui și stabilitatea trunchiului.", 1.30, 90, false, "back_row", 2, 5, 6);
            var latPulldown = CreateEx("Tracțiuni la helcometru (Lat Pulldown)", "Alternativă controlată pentru marele dorsal.", 1.05, 75, false, "back_pulldown", 2, 5);
            var cableRow = CreateEx("Ramat la cablu din șezut", "Exercițiu controlat pentru zona mediană a spatelui.", 1.00, 75, false, "back_cable", 2, 5);
            var tBarRow = CreateEx("Ramat la bara T (T-Bar Row)", "Grosime pentru spate median și trapez inferior.", 1.25, 90, false, "back_tbar", 2, 5, 6);

            // Picioare (3)
            var barbellSquat = CreateEx("Genuflexiuni cu bara (Barbell Squat)", "Exercițiu rege compus pentru întregul tren inferior.", 1.40, 90, false, "legs_squat", 3, 6, 2);
            // Intenționat supraevaluat (Ci = 1.40, pauză 60s, fără grupe secundare) pentru Scenariul 4 (Calibrare Biomecanică)!
            var legPress = CreateEx("Presă la Picioare (Leg Press)", "Exercițiu la aparat pentru cvadriceps și fesieri (necesită calibrare Ci).", 1.40, 60, false, "legs_press", 3);
            var rdl = CreateEx("Îndreptări Românești (RDL)", "Accent pe lanțul posterior: biceps femural, fesieri și lombari.", 1.35, 90, false, "legs_rdl", 3, 2);
            var legExtension = CreateEx("Extensii cvadriceps la aparat", "Izolare precisă pentru cvadriceps.", 0.90, 60, false, "legs_ext", 3);
            var lunges = CreateEx("Fandări cu gantere", "Exercițiu unilateral pentru echilibru și forță în picioare.", 1.20, 75, false, "legs_lunge", 3, 6);
            var legCurl = CreateEx("Flexii femurali la aparat (Leg Curl)", "Izolare țintită pentru biceps femural.", 0.95, 60, false, "legs_curl", 3);

            // Umeri (4)
            var ohp = CreateEx("Împins militar deasupra capului (OHP)", "Exercițiu compus pentru deltoizi și triceps.", 1.25, 90, false, "shoulders_ohp", 4, 5, 6);
            var lateralRaise = CreateEx("Ridicări laterale cu gantere", "Izolare pentru deltoidul median.", 0.90, 60, false, "shoulders_lat", 4);
            var facePull = CreateEx("Face Pull la cablu", "Deltoid posterior și sănătatea articulației umărului.", 0.85, 60, false, "shoulders_rear", 4, 2);

            // Brațe (5)
            var ezCurl = CreateEx("Flexii biceps cu bara EZ", "Exercițiu clasic de izolare pentru biceps.", 0.95, 60, false, "arms_biceps", 5);
            var tricepsPushdown = CreateEx("Extensii triceps la cablu", "Izolare eficientă pentru triceps.", 0.90, 60, false, "arms_triceps", 5);
            var hammerCurl = CreateEx("Flexii ciocan cu gantere (Hammer Curl)", "Dezvoltă brahialul și antebrațul.", 0.90, 60, false, "arms_hammer", 5);

            // Abdomen (6)
            var plank = CreateEx("Planșă izometrică (Plank)", "Exercițiu izometric cronometrat pentru stabilitatea trunchiului.", 1.00, 60, true, "abs_plank", 6, 4);
            var cableCrunch = CreateEx("Abdomene la cablu (Cable Crunch)", "Flexie cu rezistență progresivă pentru dreptul abdominal.", 0.95, 60, false, "abs_crunch", 6);

            var allExercises = new[]
            {
                benchPress, inclineDbPress, chestPressMachine, pecDeck, chestDips,
                pullUps, barbellRow, latPulldown, cableRow, tBarRow,
                barbellSquat, legPress, rdl, legExtension, lunges, legCurl,
                ohp, lateralRaise, facePull,
                ezCurl, tricepsPushdown, hammerCurl,
                plank, cableCrunch
            };
            await _db.Exercises.AddRangeAsync(allExercises, ct);
            await _db.SaveChangesAsync(ct);

            // 3. Catalog SymbolicBadges (10 recompense)
            var badges = new List<SymbolicBadge>
            {
                new() { Code = "PECTORAL_TITAN_1", Name = "Pectoral de Titan (Tier I)", Description = "Peste 2.500 kg volum la Piept într-o singură sesiune.", Category = BadgeCategory.MuscleTier, Tier = 1, SvgIconKey = "shield_chest_bronze", AuraColorHex = "#cd7f32", ThresholdValue = 2500, MuscleGroupId = 1 },
                new() { Code = "PECTORAL_TITAN_2", Name = "Pectoral de Titan (Tier II)", Description = "Peste 4.000 kg volum la Piept într-o singură sesiune.", Category = BadgeCategory.MuscleTier, Tier = 2, SvgIconKey = "shield_chest_gold", AuraColorHex = "#f59e0b", ThresholdValue = 4000, MuscleGroupId = 1 },
                new() { Code = "SPATE_ATLAS", Name = "Spate de Atlas", Description = "Peste 3.000 kg volum la Spate într-o singură sesiune.", Category = BadgeCategory.MuscleTier, Tier = 2, SvgIconKey = "shield_back_silver", AuraColorHex = "#94a3b8", ThresholdValue = 3000, MuscleGroupId = 2 },
                new() { Code = "PICIOARE_OTEL", Name = "Picioare de Oțel", Description = "Peste 4.500 kg volum la Picioare într-o singură sesiune.", Category = BadgeCategory.MuscleTier, Tier = 2, SvgIconKey = "shield_legs_gold", AuraColorHex = "#eab308", ThresholdValue = 4500, MuscleGroupId = 3 },
                new() { Code = "FARA_TIMP_PIERDUT", Name = "Sesiune Fără Timp Pierdut", Description = "Complianță peste 85% la cronometrul de pauză într-o sesiune.", Category = BadgeCategory.Timer, Tier = 1, SvgIconKey = "timer_cyan", AuraColorHex = "#06b6d4", ThresholdValue = 85 },
                new() { Code = "MAESTRU_METRONOM", Name = "Maestrul Metronomului", Description = "Complianță peste 90% la cronometrul de pauză (60-90s).", Category = BadgeCategory.Timer, Tier = 2, SvgIconKey = "timer_neon", AuraColorHex = "#38bdf8", ThresholdValue = 90 },
                new() { Code = "TITAN_SIMETRIC", Name = "Titan Simetric", Description = "Indice de simetrie musculară Sym(U) peste 85% pe Diagrama Radar.", Category = BadgeCategory.Symmetry, Tier = 1, SvgIconKey = "radar_emerald", AuraColorHex = "#10b981", ThresholdValue = 85 },
                new() { Code = "ARMONIE_COMPLETA", Name = "Armonie Completă", Description = "Indice de simetrie musculară Sym(U) peste 90% pe Diagrama Radar.", Category = BadgeCategory.Symmetry, Tier = 2, SvgIconKey = "radar_gold", AuraColorHex = "#fbbf24", ThresholdValue = 90 },
                new() { Code = "FLACARA_4", Name = "Flacăra Neîntreruptă (4 Săptămâni)", Description = "Menținerea unui streak de cel puțin 4 antrenamente consecutive.", Category = BadgeCategory.Streak, Tier = 1, SvgIconKey = "flame_silver", AuraColorHex = "#c084fc", ThresholdValue = 4 },
                new() { Code = "FLACARA_8", Name = "Flacăra Neîntreruptă (8 Săptămâni)", Description = "Menținerea unui streak de cel puțin 8 antrenamente consecutive.", Category = BadgeCategory.Streak, Tier = 2, SvgIconKey = "flame_gold", AuraColorHex = "#f97316", ThresholdValue = 8 }
            };
            await _db.SymbolicBadges.AddRangeAsync(badges, ct);
            await _db.SaveChangesAsync(ct);

            // Helper utilizatori (toți au parola Demo123!)
            User CreateUser(string username, string email, string fullName, UserRole role, ProfileVisibility visibility, AvatarTier avatarTier, int streak, int bestStreak)
            {
                var u = new User
                {
                    Id = Guid.NewGuid(),
                    Username = username,
                    Email = email,
                    FullName = fullName,
                    Role = role,
                    VisibilityMode = visibility,
                    AvatarTier = avatarTier,
                    CurrentStreak = streak,
                    BestStreak = bestStreak,
                    CreatedAtUtc = DateTime.UtcNow.AddDays(-60)
                };
                u.PasswordHash = _passwordHasher.HashPassword(u, "Demo123!");
                return u;
            }

            // 4. Utilizatori noi (17 utilizatori: 1 Privat principal, 1 Public principal, 3 Antrenori, 1 Admin, 11 Rivali Arena)
            var privateAthlete = CreateUser("darius.munteanu", "darius.privat@gymrpg.ro", "Darius Munteanu", UserRole.Athlete, ProfileVisibility.Private, AvatarTier.NoviceBorder, 3, 6);
            var publicAthlete = CreateUser("mara.arena", "mara.public@gymrpg.ro", "Mara Enescu", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.SilverAthlete, 7, 9);

            var trainerBogdan = CreateUser("coach.bogdan", "bogdan.antrenor@gymrpg.ro", "Bogdan Sava", UserRole.Trainer, ProfileVisibility.Public, AvatarTier.GoldSpartanAura, 0, 0);
            var trainerIoana = CreateUser("coach.ioana", "ioana.antrenor@gymrpg.ro", "Ioana Călin", UserRole.Trainer, ProfileVisibility.Public, AvatarTier.SilverAthlete, 0, 0);
            var trainerRazvan = CreateUser("coach.razvan", "razvan.antrenor@gymrpg.ro", "Răzvan Neagu", UserRole.Trainer, ProfileVisibility.Public, AvatarTier.SilverAthlete, 0, 0);

            var adminUser = CreateUser("admin.sorin", "admin.sorin@gymrpg.ro", "Sorin Tudor", UserRole.Admin, ProfileVisibility.Private, AvatarTier.GoldSpartanAura, 0, 0);

            // 11 rivali competitivi pentru clasamentul Arena (12 sportivi publici total -> podium + listă bogată)
            var rival1 = CreateUser("stefan.titan", "stefan@gymrpg.ro", "Ștefan Oprea", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.GoldSpartanAura, 11, 14);
            var rival2 = CreateUser("bianca.prime", "bianca@gymrpg.ro", "Bianca Moldovan", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.GoldSpartanAura, 9, 10);
            var rival3 = CreateUser("tudor.iron", "tudor@gymrpg.ro", "Tudor Nistor", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.SilverAthlete, 7, 8);
            var rival5 = CreateUser("teodora.sym", "teodora@gymrpg.ro", "Teodora Florea", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.SilverAthlete, 5, 7);
            var rival6 = CreateUser("catalin.lift", "catalin@gymrpg.ro", "Cătălin Dobre", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.SilverAthlete, 4, 6);
            var rival7 = CreateUser("simona.volt", "simona@gymrpg.ro", "Simona Barbu", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.SilverAthlete, 5, 5);
            var rival8 = CreateUser("robert.power", "robert@gymrpg.ro", "Robert Toma", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.NoviceBorder, 3, 5);
            var rival9 = CreateUser("larisa.core", "larisa@gymrpg.ro", "Larisa Stoica", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.SilverAthlete, 4, 4);
            var rival10 = CreateUser("denis.grind", "denis@gymrpg.ro", "Denis Ciobanu", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.NoviceBorder, 2, 4);
            var rival11 = CreateUser("andreea.fit", "andreea@gymrpg.ro", "Andreea Marin", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.NoviceBorder, 3, 3);
            var rival12 = CreateUser("cosmin.novice", "cosmin@gymrpg.ro", "Cosmin Rusu", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.NoviceBorder, 1, 2);

            var allUsers = new[]
            {
                privateAthlete, publicAthlete,
                trainerBogdan, trainerIoana, trainerRazvan,
                adminUser,
                rival1, rival2, rival3, rival5, rival6, rival7, rival8, rival9, rival10, rival11, rival12
            };
            await _db.Users.AddRangeAsync(allUsers, ct);
            await _db.SaveChangesAsync(ct);

            // Helper progres RPG pe cele 6 grupe musculare
            async Task SeedMuscleProgressAsync(User user, int[] xpPerMuscle)
            {
                var list = new List<UserMuscleProgress>();
                int totalXp = 0;
                for (int mgId = 1; mgId <= 6; mgId++)
                {
                    int xp = xpPerMuscle[mgId - 1];
                    totalXp += xp;
                    int level = (int)Math.Floor(Math.Pow(xp / 500.0, 2.0 / 3.0) + 1e-9) + 1;
                    double radarScore = Math.Min(100.0, (level / 50.0) * 100.0);
                    list.Add(new UserMuscleProgress
                    {
                        UserId = user.Id,
                        MuscleGroupId = mgId,
                        TotalXp = xp,
                        Level = level,
                        RadarScore = Math.Round(radarScore, 2),
                        UpdatedAtUtc = DateTime.UtcNow.AddDays(-2)
                    });
                }
                user.TotalXp = totalXp;
                await _db.UserMuscleProgresses.AddRangeAsync(list, ct);
            }

            // Sportiv privat (Darius): asimetrie clară pe Picioare (3) & Spate (2) -> Sym ~68%, declanșează diagnostic S2 + misiune săptămânală pe Picioare!
            await SeedMuscleProgressAsync(privateAthlete, new[] { 20500, 5600, 3550, 14500, 17200, 9800 });
            // Sportiv public (Mara): echilibrat (~89% simetrie), gata de urcare pe podium (#4 -> #3)
            await SeedMuscleProgressAsync(publicAthlete, new[] { 25200, 22800, 19400, 21600, 23400, 20200 });
            // Rivali Arena
            await SeedMuscleProgressAsync(rival1, new[] { 35500, 33800, 32200, 30500, 31200, 29400 }); // #1 Sym ~95%
            await SeedMuscleProgressAsync(rival2, new[] { 28800, 29400, 30100, 27600, 26800, 28200 }); // #2 Sym ~96%
            await SeedMuscleProgressAsync(rival3, new[] { 26800, 21900, 18200, 23100, 24500, 18800 }); // #3 Sym ~88%
            await SeedMuscleProgressAsync(rival5, new[] { 19200, 18800, 20100, 17900, 17400, 18500 }); // #5 Sym ~94%
            await SeedMuscleProgressAsync(rival6, new[] { 17400, 15200, 13400, 14800, 16100, 12900 }); // #6 Sym ~86%
            await SeedMuscleProgressAsync(rival7, new[] { 15600, 15900, 16200, 14900, 14500, 15200 }); // #7 Sym ~93%
            await SeedMuscleProgressAsync(rival8, new[] { 14800, 11400, 9600, 12600, 13400, 9200 });   // #8 Sym ~84%
            await SeedMuscleProgressAsync(rival9, new[] { 12800, 12400, 13100, 11800, 11500, 12600 }); // #9 Sym ~91%
            await SeedMuscleProgressAsync(rival10, new[] { 11200, 8900, 7400, 9800, 10400, 7200 });    // #10 Sym ~81%
            await SeedMuscleProgressAsync(rival11, new[] { 9800, 9400, 10200, 8900, 8600, 9100 });     // #11 Sym ~89%
            await SeedMuscleProgressAsync(rival12, new[] { 7200, 5600, 4800, 6100, 6500, 4400 });      // #12 Sym ~78%

            // Insigne inițiale
            var badgeByCode = badges.ToDictionary(b => b.Code);
            await _db.UserBadges.AddRangeAsync(new[]
            {
                new UserBadge { UserId = privateAthlete.Id, BadgeId = badgeByCode["PECTORAL_TITAN_1"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-18) },
                new UserBadge { UserId = publicAthlete.Id, BadgeId = badgeByCode["PECTORAL_TITAN_1"].Id, IsEquipped = false, UnlockedAtUtc = DateTime.UtcNow.AddDays(-25) },
                new UserBadge { UserId = publicAthlete.Id, BadgeId = badgeByCode["TITAN_SIMETRIC"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-9) },
                new UserBadge { UserId = publicAthlete.Id, BadgeId = badgeByCode["FLACARA_4"].Id, IsEquipped = false, UnlockedAtUtc = DateTime.UtcNow.AddDays(-6) },
                new UserBadge { UserId = rival1.Id, BadgeId = badgeByCode["ARMONIE_COMPLETA"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-12) },
                new UserBadge { UserId = rival2.Id, BadgeId = badgeByCode["MAESTRU_METRONOM"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-10) },
                new UserBadge { UserId = rival3.Id, BadgeId = badgeByCode["PECTORAL_TITAN_2"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-7) },
                new UserBadge { UserId = rival5.Id, BadgeId = badgeByCode["TITAN_SIMETRIC"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-5) },
                new UserBadge { UserId = rival7.Id, BadgeId = badgeByCode["FARA_TIMP_PIERDUT"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-4) }
            }, ct);

            string PlanSets(params (double kg, int reps)[] sets)
                => JsonSerializer.Serialize(sets.Select((s, idx) => new { setOrder = idx + 1, weightKg = s.kg, reps = s.reps }));

            var now = DateTime.UtcNow;

            WorkoutTemplate MakeTemplate(User user, string name, string desc, int daysAgo, params TemplateExercise[] exercises)
            {
                var tpl = new WorkoutTemplate
                {
                    UserId = user.Id,
                    Name = name,
                    Description = desc,
                    CreatedAtUtc = now.AddDays(-daysAgo),
                    Exercises = new List<TemplateExercise>()
                };
                int order = 1;
                foreach (var ex in exercises)
                {
                    ex.SortOrder = order++;
                    tpl.Exercises.Add(ex);
                }
                return tpl;
            }

            // 5. Șabloane bogate (9 pentru Darius -> 3 pagini la pageSize=4; 6 pentru Mara -> 2 pagini)
            var pushTemplatePrivate = MakeTemplate(
                privateAthlete,
                "Push Day — Piept, Umeri & Triceps",
                "Rutina principală de forță și hipertrofie pentru partea superioară (piramidă progresivă).",
                1,
                new TemplateExercise { ExerciseId = benchPress.Id, TargetSets = 3, TargetReps = 8, RestSec = 90, PlannedSetsJson = PlanSets((70, 8), (70, 8), (72.5, 6)) },
                new TemplateExercise { ExerciseId = inclineDbPress.Id, TargetSets = 3, TargetReps = 10, RestSec = 75, PlannedSetsJson = PlanSets((24, 10), (24, 10), (24, 9)) },
                new TemplateExercise { ExerciseId = ohp.Id, TargetSets = 3, TargetReps = 10, RestSec = 75, PlannedSetsJson = PlanSets((40, 10), (42.5, 8), (42.5, 8)) },
                new TemplateExercise { ExerciseId = tricepsPushdown.Id, TargetSets = 3, TargetReps = 12, RestSec = 60, PlannedSetsJson = PlanSets((25, 12), (27.5, 12), (27.5, 10)) }
            );

            var legsBackTemplatePrivate = MakeTemplate(
                privateAthlete,
                "Corectare Simetrie — Picioare & Spate",
                "Rutină dedicată recuperării grupelor musculare rămase în urmă pe Radar.",
                2,
                new TemplateExercise { ExerciseId = barbellSquat.Id, TargetSets = 4, TargetReps = 8, RestSec = 90, PlannedSetsJson = PlanSets((60, 10), (70, 8), (75, 8), (80, 6)) },
                new TemplateExercise { ExerciseId = rdl.Id, TargetSets = 3, TargetReps = 10, RestSec = 90, PlannedSetsJson = PlanSets((60, 10), (65, 10), (70, 8)) },
                new TemplateExercise { ExerciseId = latPulldown.Id, TargetSets = 3, TargetReps = 10, RestSec = 75, PlannedSetsJson = PlanSets((50, 12), (55, 10), (55, 10)) },
                new TemplateExercise { ExerciseId = cableRow.Id, TargetSets = 3, TargetReps = 12, RestSec = 75, PlannedSetsJson = PlanSets((45, 12), (50, 12), (50, 10)) }
            );

            var pullPowerPrivate = MakeTemplate(
                privateAthlete,
                "Pull Power — Spate & Biceps",
                "Volum mare pe dorsal, trapez median și flexori ai brațului.",
                3,
                new TemplateExercise { ExerciseId = pullUps.Id, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new TemplateExercise { ExerciseId = barbellRow.Id, TargetSets = 4, TargetReps = 8, RestSec = 90, PlannedSetsJson = PlanSets((60, 10), (65, 8), (70, 8), (70, 6)) },
                new TemplateExercise { ExerciseId = tBarRow.Id, TargetSets = 3, TargetReps = 10, RestSec = 75 },
                new TemplateExercise { ExerciseId = ezCurl.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = hammerCurl.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 }
            );

            var lowerHyperPrivate = MakeTemplate(
                privateAthlete,
                "Lower Body Hypertrophy",
                "Focus complet pe cvadriceps, femurali și stabilitate unilaterală.",
                4,
                new TemplateExercise { ExerciseId = barbellSquat.Id, TargetSets = 4, TargetReps = 8, RestSec = 90 },
                new TemplateExercise { ExerciseId = legPress.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = lunges.Id, TargetSets = 3, TargetReps = 10, RestSec = 75 },
                new TemplateExercise { ExerciseId = legExtension.Id, TargetSets = 3, TargetReps = 15, RestSec = 60 },
                new TemplateExercise { ExerciseId = legCurl.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 }
            );

            var upperPumpPrivate = MakeTemplate(
                privateAthlete,
                "Upper Body Pump 45m",
                "Antrenament rapid cu pauze scurte și intensitate ridicată.",
                5,
                new TemplateExercise { ExerciseId = chestPressMachine.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = latPulldown.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = lateralRaise.Id, TargetSets = 4, TargetReps = 15, RestSec = 45 },
                new TemplateExercise { ExerciseId = facePull.Id, TargetSets = 3, TargetReps = 15, RestSec = 45 }
            );

            var armsShouldersPrivate = MakeTemplate(
                privateAthlete,
                "Deltoizi & Brațe Focus",
                "Sesiune de detaliu pentru umeri 3D, biceps și triceps.",
                6,
                new TemplateExercise { ExerciseId = ohp.Id, TargetSets = 4, TargetReps = 8, RestSec = 90 },
                new TemplateExercise { ExerciseId = lateralRaise.Id, TargetSets = 4, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = ezCurl.Id, TargetSets = 3, TargetReps = 10, RestSec = 60 },
                new TemplateExercise { ExerciseId = tricepsPushdown.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = hammerCurl.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 }
            );

            var coreIsoPrivate = MakeTemplate(
                privateAthlete,
                "Core & Stabilitate Izometrică",
                "Sesiune scurtă de abdomen, izometrie și mobilitate de umăr.",
                7,
                new TemplateExercise { ExerciseId = plank.Id, TargetSets = 3, TargetReps = 60, RestSec = 60, PlannedSetsJson = PlanSets((0, 60), (0, 60), (0, 75)) },
                new TemplateExercise { ExerciseId = cableCrunch.Id, TargetSets = 4, TargetReps = 15, RestSec = 60, PlannedSetsJson = PlanSets((30, 15), (35, 15), (35, 12), (40, 12)) },
                new TemplateExercise { ExerciseId = facePull.Id, TargetSets = 3, TargetReps = 15, RestSec = 60 }
            );

            var fullBodyExpressPrivate = MakeTemplate(
                privateAthlete,
                "Full Body Express",
                "Toate cele 6 grupe musculare într-o singură sesiune eficientă.",
                8,
                new TemplateExercise { ExerciseId = benchPress.Id, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new TemplateExercise { ExerciseId = barbellRow.Id, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new TemplateExercise { ExerciseId = barbellSquat.Id, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new TemplateExercise { ExerciseId = lateralRaise.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = plank.Id, TargetSets = 2, TargetReps = 60, RestSec = 60 }
            );

            var chestPyramidPrivate = MakeTemplate(
                privateAthlete,
                "Forță Piept — Piramidă 5 Serii",
                "Progresie de greutăți pe 5 serii pentru testarea editorului multi-set.",
                9,
                new TemplateExercise { ExerciseId = benchPress.Id, TargetSets = 5, TargetReps = 10, RestSec = 105, PlannedSetsJson = PlanSets((55, 12), (65, 10), (72.5, 8), (77.5, 6), (82.5, 4)) },
                new TemplateExercise { ExerciseId = chestDips.Id, TargetSets = 3, TargetReps = 10, RestSec = 75 },
                new TemplateExercise { ExerciseId = pecDeck.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 }
            );

            // Șabloane Mara (Public — S3, 6 șabloane)
            var arenaTemplatePublic = MakeTemplate(
                publicAthlete,
                "Arena Full Power — Push & Legs",
                "Antrenament echilibrat pentru XP maxim și simetrie peste 90%.",
                1,
                new TemplateExercise { ExerciseId = benchPress.Id, TargetSets = 3, TargetReps = 8, RestSec = 90, PlannedSetsJson = PlanSets((80, 8), (82.5, 8), (85, 6)) },
                new TemplateExercise { ExerciseId = barbellSquat.Id, TargetSets = 3, TargetReps = 8, RestSec = 90, PlannedSetsJson = PlanSets((95, 8), (100, 8), (102.5, 6)) },
                new TemplateExercise { ExerciseId = barbellRow.Id, TargetSets = 3, TargetReps = 10, RestSec = 90 },
                new TemplateExercise { ExerciseId = plank.Id, TargetSets = 2, TargetReps = 60, RestSec = 60 }
            );

            var arenaPullPublic = MakeTemplate(
                publicAthlete,
                "Arena Pull & Core",
                "Spate dens + stabilitate trunchi cu complianță ridicată la cronometru.",
                2,
                new TemplateExercise { ExerciseId = pullUps.Id, TargetSets = 4, TargetReps = 10, RestSec = 90 },
                new TemplateExercise { ExerciseId = tBarRow.Id, TargetSets = 3, TargetReps = 10, RestSec = 75 },
                new TemplateExercise { ExerciseId = facePull.Id, TargetSets = 3, TargetReps = 15, RestSec = 60 },
                new TemplateExercise { ExerciseId = cableCrunch.Id, TargetSets = 3, TargetReps = 15, RestSec = 60 }
            );

            var arenaLegsPublic = MakeTemplate(
                publicAthlete,
                "Arena Lower Strength",
                "Forță picioare pentru scor maxim pe Radar și podium săptămânal.",
                3,
                new TemplateExercise { ExerciseId = barbellSquat.Id, TargetSets = 4, TargetReps = 6, RestSec = 105 },
                new TemplateExercise { ExerciseId = rdl.Id, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new TemplateExercise { ExerciseId = lunges.Id, TargetSets = 3, TargetReps = 10, RestSec = 75 },
                new TemplateExercise { ExerciseId = legCurl.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 }
            );

            var arenaPushPublic = MakeTemplate(
                publicAthlete,
                "Arena Upper Push",
                "Pectoral și umeri cu tempo strict.",
                4,
                new TemplateExercise { ExerciseId = inclineDbPress.Id, TargetSets = 4, TargetReps = 10, RestSec = 75 },
                new TemplateExercise { ExerciseId = chestDips.Id, TargetSets = 3, TargetReps = 10, RestSec = 75 },
                new TemplateExercise { ExerciseId = ohp.Id, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new TemplateExercise { ExerciseId = lateralRaise.Id, TargetSets = 3, TargetReps = 15, RestSec = 60 }
            );

            var arenaArmsPublic = MakeTemplate(
                publicAthlete,
                "Arena Arms & Conditioning",
                "Biceps, triceps și abdomen la cablu.",
                5,
                new TemplateExercise { ExerciseId = ezCurl.Id, TargetSets = 3, TargetReps = 10, RestSec = 60 },
                new TemplateExercise { ExerciseId = tricepsPushdown.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = hammerCurl.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = plank.Id, TargetSets = 3, TargetReps = 60, RestSec = 60 }
            );

            var arenaMetabolicPublic = MakeTemplate(
                publicAthlete,
                "Arena Symmetry Balance",
                "Rutină completă de întreținere a indicelui Sym(U) > 90%.",
                6,
                new TemplateExercise { ExerciseId = chestPressMachine.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = cableRow.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = legExtension.Id, TargetSets = 3, TargetReps = 12, RestSec = 60 },
                new TemplateExercise { ExerciseId = lateralRaise.Id, TargetSets = 3, TargetReps = 15, RestSec = 45 }
            );

            await _db.WorkoutTemplates.AddRangeAsync(new[]
            {
                pushTemplatePrivate, legsBackTemplatePrivate, pullPowerPrivate, lowerHyperPrivate, upperPumpPrivate,
                armsShouldersPrivate, coreIsoPrivate, fullBodyExpressPrivate, chestPyramidPrivate,
                arenaTemplatePublic, arenaPullPublic, arenaLegsPublic, arenaPushPublic, arenaArmsPublic, arenaMetabolicPublic
            }, ct);

            // 6. Misiuni personale bogate (11 pentru Darius: 2 gata de revendicat, 6 active, 3 revendicate; 7 pentru Mara)
            await _db.PersonalQuests.AddRangeAsync(new[]
            {
                // --- Darius: 2 finalizate & nerevendicate (aprind badge-ul auriu pe Acasă imediat!) ---
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Record de volum la Umeri (1.800 kg)",
                    Description = "Ai depășit pragul de 1.800 kg la umeri — revendică recompensa XP!",
                    Type = QuestType.Volume,
                    MuscleGroupId = 4,
                    TargetValue = 1800,
                    CurrentProgress = 1800,
                    XpReward = 220,
                    IsCompleted = true,
                    IsRewardClaimed = false,
                    CompletedAtUtc = now.AddDays(-1)
                },
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Seria de 3 antrenamente consecutive",
                    Description = "Ai atins 3 sesiuni la rând — ia-ți XP-ul bonus!",
                    Type = QuestType.Streak,
                    TargetValue = 3,
                    CurrentProgress = 3,
                    XpReward = 150,
                    IsCompleted = true,
                    IsRewardClaimed = false,
                    CompletedAtUtc = now.AddDays(-2)
                },
                // --- Darius: 6 misiuni active (in progress) ---
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Depășește 3.200 kg volum la Piept",
                    Description = "Acumulează cel puțin 3.200 kg la exercițiile de Piept în această săptămână.",
                    Type = QuestType.Volume,
                    MuscleGroupId = 1,
                    TargetValue = 3200,
                    CurrentProgress = 1850,
                    XpReward = 250,
                    IsCompleted = false
                },
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Disciplină pe cronometru (>85%)",
                    Description = "Finalizează o sesiune respectând pauza recomandată la peste 85% dintre serii.",
                    Type = QuestType.Timer,
                    TargetValue = 85,
                    CurrentProgress = 68,
                    XpReward = 180,
                    IsCompleted = false
                },
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Seria de 4 antrenamente",
                    Description = "Ajungi la 4 antrenamente consecutive fără pauză mai mare de 7 zile.",
                    Type = QuestType.Streak,
                    TargetValue = 4,
                    CurrentProgress = 3,
                    XpReward = 200,
                    IsCompleted = false
                },
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Recuperare Picioare — 4.500 kg",
                    Description = "Ridică 4.500 kg cumulat pe exerciții de picioare pentru a echilibra Radar-ul.",
                    Type = QuestType.Volume,
                    MuscleGroupId = 3,
                    TargetValue = 4500,
                    CurrentProgress = 1420,
                    XpReward = 320,
                    IsCompleted = false
                },
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Spate solid — 3.000 kg volum",
                    Description = "Include tracțiuni și ramat pentru a aduce Spatele peste nivelul 6.",
                    Type = QuestType.Volume,
                    MuscleGroupId = 2,
                    TargetValue = 3000,
                    CurrentProgress = 1100,
                    XpReward = 260,
                    IsCompleted = false
                },
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Abdomen de oțel — 1.200 kg",
                    Description = "Acumulează volum constant pe exercițiile de trunchi.",
                    Type = QuestType.Volume,
                    MuscleGroupId = 6,
                    TargetValue = 1200,
                    CurrentProgress = 480,
                    XpReward = 160,
                    IsCompleted = false
                },
                // --- Darius: 3 misiuni deja finalizate & revendicate (pentru testare filtru Finalizate + Ștergere) ---
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Primul prag de 2.000 kg la Piept",
                    Description = "Misiune completată și revendicată luna aceasta.",
                    Type = QuestType.Volume,
                    MuscleGroupId = 1,
                    TargetValue = 2000,
                    CurrentProgress = 2000,
                    XpReward = 200,
                    IsCompleted = true,
                    IsRewardClaimed = true,
                    CompletedAtUtc = now.AddDays(-11),
                    ClaimedAtUtc = now.AddDays(-11)
                },
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Brațe 1.500 kg volum",
                    Description = "Volum atins pe flexii și extensii.",
                    Type = QuestType.Volume,
                    MuscleGroupId = 5,
                    TargetValue = 1500,
                    CurrentProgress = 1500,
                    XpReward = 180,
                    IsCompleted = true,
                    IsRewardClaimed = true,
                    CompletedAtUtc = now.AddDays(-15),
                    ClaimedAtUtc = now.AddDays(-15)
                },
                new PersonalQuest
                {
                    UserId = privateAthlete.Id,
                    Title = "Constanță de început (2 sesiuni)",
                    Description = "Două antrenamente finalizate consecutiv.",
                    Type = QuestType.Streak,
                    TargetValue = 2,
                    CurrentProgress = 2,
                    XpReward = 120,
                    IsCompleted = true,
                    IsRewardClaimed = true,
                    CompletedAtUtc = now.AddDays(-20),
                    ClaimedAtUtc = now.AddDays(-19)
                },

                // --- Mara (Public — S3): 7 misiuni ---
                new PersonalQuest
                {
                    UserId = publicAthlete.Id,
                    Title = "Serie de 6 sesiuni în Arena",
                    Description = "Ai atins 6 sesiuni consecutive — revendică bonusul!",
                    Type = QuestType.Streak,
                    TargetValue = 6,
                    CurrentProgress = 6,
                    XpReward = 240,
                    IsCompleted = true,
                    IsRewardClaimed = false,
                    CompletedAtUtc = now.AddDays(-1)
                },
                new PersonalQuest
                {
                    UserId = publicAthlete.Id,
                    Title = "Asaltul Podiumului (>90% cronometru)",
                    Description = "Menține ritmul competitiv cu >90% respectare a cronometrului.",
                    Type = QuestType.Timer,
                    TargetValue = 90,
                    CurrentProgress = 84,
                    XpReward = 220,
                    IsCompleted = false
                },
                new PersonalQuest
                {
                    UserId = publicAthlete.Id,
                    Title = "Volum Picioare — 5.000 kg",
                    Description = "Genuflexiuni și RDL pentru a trece pe locul #3 în Arena.",
                    Type = QuestType.Volume,
                    MuscleGroupId = 3,
                    TargetValue = 5000,
                    CurrentProgress = 2900,
                    XpReward = 300,
                    IsCompleted = false
                },
                new PersonalQuest
                {
                    UserId = publicAthlete.Id,
                    Title = "Volum Spate — 4.000 kg",
                    Description = "Tracțiuni și ramat cu execuție curată.",
                    Type = QuestType.Volume,
                    MuscleGroupId = 2,
                    TargetValue = 4000,
                    CurrentProgress = 2150,
                    XpReward = 260,
                    IsCompleted = false
                },
                new PersonalQuest
                {
                    UserId = publicAthlete.Id,
                    Title = "Streak de 8 sesiuni",
                    Description = "Menține ritmul fără întrerupere timp de 8 sesiuni.",
                    Type = QuestType.Streak,
                    TargetValue = 8,
                    CurrentProgress = 6,
                    XpReward = 350,
                    IsCompleted = false
                },
                new PersonalQuest
                {
                    UserId = publicAthlete.Id,
                    Title = "Piept 3.500 kg (Revendicat)",
                    Description = "Obiectiv atins săptămâna trecută.",
                    Type = QuestType.Volume,
                    MuscleGroupId = 1,
                    TargetValue = 3500,
                    CurrentProgress = 3500,
                    XpReward = 250,
                    IsCompleted = true,
                    IsRewardClaimed = true,
                    CompletedAtUtc = now.AddDays(-8),
                    ClaimedAtUtc = now.AddDays(-8)
                },
                new PersonalQuest
                {
                    UserId = publicAthlete.Id,
                    Title = "Cronometru >85% (Revendicat)",
                    Description = "Pauze respectate exemplar.",
                    Type = QuestType.Timer,
                    TargetValue = 85,
                    CurrentProgress = 89,
                    XpReward = 180,
                    IsCompleted = true,
                    IsRewardClaimed = true,
                    CompletedAtUtc = now.AddDays(-12),
                    ClaimedAtUtc = now.AddDays(-12)
                }
            }, ct);

            // 7. Sesiuni istorice bogate (ultimele 30 zile -> testare paginare Istoric, Radar, Arena, Anomalie S4)
            WorkoutSession BuildSession(User user, Guid? templateId, string name, int daysAgo, int durationSec, double timerCompliance, int xpEarned, double symSnap, List<WorkoutSet> sets)
            {
                var session = new WorkoutSession
                {
                    Id = Guid.NewGuid(),
                    UserId = user.Id,
                    TemplateId = templateId,
                    Name = name,
                    StartedAtUtc = now.AddDays(-daysAgo).AddSeconds(-durationSec),
                    CompletedAtUtc = now.AddDays(-daysAgo),
                    ActiveDurationSec = durationSec,
                    TimerCompliance = timerCompliance,
                    XpEarned = xpEarned,
                    SymmetrySnapshot = symSnap,
                    Sets = sets
                };
                foreach (var s in sets) s.SessionId = session.Id;
                return session;
            }

            var historicalSessions = new List<WorkoutSession>
            {
                // ================= DARIUS (16 sesiuni în ultimele 29 zile + 4 sesiuni de acum >30 zile!) =================
                // Progres clar pe Radar (30 zile): Piept/Umeri/Brațe/Abdomen +2..3 nivele, Spate +1 nivel, Picioare stagnare la L4 (S2)!
                // Sesiunea cea mai recentă Push Day (acum 4 zile) — oferă pre-completarea exactă CF4 (70kg x 8 Bench, 24kg x 10 Incline)
                BuildSession(privateAthlete, pushTemplatePrivate.Id, "Push Day — Piept, Umeri & Triceps", 4, 2940, 66.7, 680, 66.4, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 70, Reps = 8, ExecutionSec = 32, RestTakenSec = 115, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 185 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 70, Reps = 8, ExecutionSec = 34, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 195 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 3, WeightKg = 72.5, Reps = 6, ExecutionSec = 30, RestTakenSec = 130, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 165 },
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 1, WeightKg = 24, Reps = 10, ExecutionSec = 35, RestTakenSec = 80, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 155 },
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 2, WeightKg = 24, Reps = 10, ExecutionSec = 36, RestTakenSec = 78, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 155 },
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 3, WeightKg = 24, Reps = 9, ExecutionSec = 34, RestTakenSec = 110, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 140 },
                    new() { ExerciseId = ohp.Id, SetOrder = 1, WeightKg = 40, Reps = 10, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 175 },
                    new() { ExerciseId = ohp.Id, SetOrder = 2, WeightKg = 40, Reps = 9, ExecutionSec = 30, RestTakenSec = 125, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 155 },
                    new() { ExerciseId = tricepsPushdown.Id, SetOrder = 1, WeightKg = 25, Reps = 12, ExecutionSec = 28, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 150 },
                    new() { ExerciseId = tricepsPushdown.Id, SetOrder = 2, WeightKg = 25, Reps = 12, ExecutionSec = 29, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 150 }
                }),
                BuildSession(privateAthlete, armsShouldersPrivate.Id, "Deltoizi & Brațe Focus", 6, 2650, 72.0, 540, 66.8, new List<WorkoutSet>
                {
                    new() { ExerciseId = lateralRaise.Id, SetOrder = 1, WeightKg = 12, Reps = 12, ExecutionSec = 28, RestTakenSec = 65, IsPrOverload = true, IsTimerCompliant = true, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = lateralRaise.Id, SetOrder = 2, WeightKg = 12, Reps = 12, ExecutionSec = 28, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 195 },
                    new() { ExerciseId = lateralRaise.Id, SetOrder = 3, WeightKg = 12, Reps = 12, ExecutionSec = 28, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 195 },
                    new() { ExerciseId = ezCurl.Id, SetOrder = 1, WeightKg = 32.5, Reps = 10, ExecutionSec = 29, RestTakenSec = 62, IsPrOverload = true, IsTimerCompliant = true, XpAwardedSnapshot = 240 },
                    new() { ExerciseId = ezCurl.Id, SetOrder = 2, WeightKg = 32.5, Reps = 10, ExecutionSec = 29, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = hammerCurl.Id, SetOrder = 1, WeightKg = 14, Reps = 12, ExecutionSec = 27, RestTakenSec = 85, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 190 },
                    new() { ExerciseId = hammerCurl.Id, SetOrder = 2, WeightKg = 14, Reps = 12, ExecutionSec = 27, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 190 }
                }),
                BuildSession(privateAthlete, upperPumpPrivate.Id, "Upper Body Pump 45m", 8, 2500, 68.5, 515, 67.0, new List<WorkoutSet>
                {
                    new() { ExerciseId = chestPressMachine.Id, SetOrder = 1, WeightKg = 65, Reps = 10, ExecutionSec = 30, RestTakenSec = 78, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 1, WeightKg = 45, Reps = 12, ExecutionSec = 28, RestTakenSec = 85, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 2, WeightKg = 45, Reps = 12, ExecutionSec = 28, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 3, WeightKg = 45, Reps = 12, ExecutionSec = 28, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 }
                }),
                BuildSession(privateAthlete, coreIsoPrivate.Id, "Core & Stabilitate Izometrică", 10, 1950, 75.0, 390, 67.1, new List<WorkoutSet>
                {
                    new() { ExerciseId = plank.Id, SetOrder = 1, WeightKg = 50, Reps = 1, ExecutionSec = 60, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 340 },
                    new() { ExerciseId = plank.Id, SetOrder = 2, WeightKg = 50, Reps = 1, ExecutionSec = 60, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 340 },
                    new() { ExerciseId = cableCrunch.Id, SetOrder = 1, WeightKg = 35, Reps = 15, ExecutionSec = 30, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 290 },
                    new() { ExerciseId = cableCrunch.Id, SetOrder = 2, WeightKg = 35, Reps = 15, ExecutionSec = 30, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 290 }
                }),
                BuildSession(privateAthlete, chestPyramidPrivate.Id, "Forță Piept — Piramidă 5 Serii", 12, 3150, 64.0, 645, 66.9, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 67.5, Reps = 8, ExecutionSec = 30, RestTakenSec = 92, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 240 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 67.5, Reps = 8, ExecutionSec = 31, RestTakenSec = 120, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 3, WeightKg = 70, Reps = 8, ExecutionSec = 32, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 240 },
                    new() { ExerciseId = chestDips.Id, SetOrder = 1, WeightKg = 75, Reps = 10, ExecutionSec = 32, RestTakenSec = 110, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = chestDips.Id, SetOrder = 2, WeightKg = 75, Reps = 10, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 }
                }),
                BuildSession(privateAthlete, pullPowerPrivate.Id, "Pull Power — Spate & Biceps", 14, 2800, 70.0, 560, 67.5, new List<WorkoutSet>
                {
                    new() { ExerciseId = latPulldown.Id, SetOrder = 1, WeightKg = 52.5, Reps = 10, ExecutionSec = 30, RestTakenSec = 78, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = latPulldown.Id, SetOrder = 2, WeightKg = 52.5, Reps = 10, ExecutionSec = 30, RestTakenSec = 78, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = ezCurl.Id, SetOrder = 1, WeightKg = 30, Reps = 10, ExecutionSec = 28, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = ezCurl.Id, SetOrder = 2, WeightKg = 30, Reps = 10, ExecutionSec = 28, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 }
                }),
                BuildSession(privateAthlete, pushTemplatePrivate.Id, "Push Day — Piept, Umeri & Triceps", 16, 2890, 65.0, 620, 67.3, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 67.5, Reps = 8, ExecutionSec = 31, RestTakenSec = 110, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 67.5, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 1, WeightKg = 22, Reps = 10, ExecutionSec = 32, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 190 },
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 2, WeightKg = 22, Reps = 10, ExecutionSec = 32, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 190 }
                }),
                BuildSession(privateAthlete, armsShouldersPrivate.Id, "Deltoizi & Brațe Focus", 18, 2450, 71.0, 490, 67.4, new List<WorkoutSet>
                {
                    new() { ExerciseId = ohp.Id, SetOrder = 1, WeightKg = 37.5, Reps = 10, ExecutionSec = 30, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = ohp.Id, SetOrder = 2, WeightKg = 37.5, Reps = 10, ExecutionSec = 30, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = tricepsPushdown.Id, SetOrder = 1, WeightKg = 25, Reps = 12, ExecutionSec = 27, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = tricepsPushdown.Id, SetOrder = 2, WeightKg = 25, Reps = 12, ExecutionSec = 27, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 }
                }),
                BuildSession(privateAthlete, upperPumpPrivate.Id, "Upper Body Pump 45m", 19, 2400, 66.0, 470, 67.5, new List<WorkoutSet>
                {
                    new() { ExerciseId = chestPressMachine.Id, SetOrder = 1, WeightKg = 62.5, Reps = 10, ExecutionSec = 29, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 1, WeightKg = 42.5, Reps = 12, ExecutionSec = 28, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = facePull.Id, SetOrder = 1, WeightKg = 22.5, Reps = 15, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = facePull.Id, SetOrder = 2, WeightKg = 22.5, Reps = 15, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 }
                }),
                BuildSession(privateAthlete, pushTemplatePrivate.Id, "Push Day — Piept, Umeri & Triceps", 21, 3020, 68.0, 605, 67.8, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 65, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 65, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 1, WeightKg = 22, Reps = 10, ExecutionSec = 33, RestTakenSec = 80, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 190 },
                    new() { ExerciseId = tricepsPushdown.Id, SetOrder = 1, WeightKg = 22.5, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 190 }
                }),
                BuildSession(privateAthlete, legsBackTemplatePrivate.Id, "Corectare Simetrie — Picioare & Spate", 22, 2450, 64.0, 420, 68.4, new List<WorkoutSet>
                {
                    new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 60, Reps = 8, ExecutionSec = 34, RestTakenSec = 125, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 95 },
                    new() { ExerciseId = barbellSquat.Id, SetOrder = 2, WeightKg = 60, Reps = 8, ExecutionSec = 35, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 105 },
                    new() { ExerciseId = latPulldown.Id, SetOrder = 1, WeightKg = 50, Reps = 10, ExecutionSec = 30, RestTakenSec = 80, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 180 }
                }),
                BuildSession(privateAthlete, coreIsoPrivate.Id, "Core & Stabilitate Izometrică", 23, 1850, 74.0, 360, 68.3, new List<WorkoutSet>
                {
                    new() { ExerciseId = plank.Id, SetOrder = 1, WeightKg = 50, Reps = 1, ExecutionSec = 55, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 340 },
                    new() { ExerciseId = plank.Id, SetOrder = 2, WeightKg = 50, Reps = 1, ExecutionSec = 55, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 340 },
                    new() { ExerciseId = cableCrunch.Id, SetOrder = 1, WeightKg = 32.5, Reps = 15, ExecutionSec = 30, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 290 },
                    new() { ExerciseId = cableCrunch.Id, SetOrder = 2, WeightKg = 32.5, Reps = 15, ExecutionSec = 30, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 290 }
                }),
                BuildSession(privateAthlete, fullBodyExpressPrivate.Id, "Full Body Express", 25, 2950, 69.0, 580, 68.6, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 65, Reps = 8, ExecutionSec = 30, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = barbellRow.Id, SetOrder = 1, WeightKg = 55, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = barbellRow.Id, SetOrder = 2, WeightKg = 55, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = lateralRaise.Id, SetOrder = 1, WeightKg = 10, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 190 }
                }),
                BuildSession(privateAthlete, armsShouldersPrivate.Id, "Deltoizi & Brațe Focus", 26, 2380, 70.0, 455, 68.5, new List<WorkoutSet>
                {
                    new() { ExerciseId = ezCurl.Id, SetOrder = 1, WeightKg = 27.5, Reps = 10, ExecutionSec = 28, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = ezCurl.Id, SetOrder = 2, WeightKg = 27.5, Reps = 10, ExecutionSec = 28, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = hammerCurl.Id, SetOrder = 1, WeightKg = 12, Reps = 12, ExecutionSec = 27, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = lateralRaise.Id, SetOrder = 1, WeightKg = 10, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 }
                }),
                BuildSession(privateAthlete, chestPyramidPrivate.Id, "Forță Piept — Piramidă 5 Serii", 27, 3050, 62.5, 595, 68.2, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 62.5, Reps = 10, ExecutionSec = 32, RestTakenSec = 115, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 65, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 1, WeightKg = 42.5, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 }
                }),
                BuildSession(privateAthlete, upperPumpPrivate.Id, "Upper Body Pump 45m", 29, 2300, 67.0, 440, 68.1, new List<WorkoutSet>
                {
                    new() { ExerciseId = chestPressMachine.Id, SetOrder = 1, WeightKg = 60, Reps = 10, ExecutionSec = 29, RestTakenSec = 78, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 1, WeightKg = 40, Reps = 12, ExecutionSec = 28, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 230 },
                    new() { ExerciseId = tricepsPushdown.Id, SetOrder = 1, WeightKg = 22.5, Reps = 12, ExecutionSec = 27, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 200 }
                }),
                // Sesiuni de bază de acum >30 zile (istoric anterior ferestrei Radar de 30 zile!)
                BuildSession(privateAthlete, pushTemplatePrivate.Id, "Push Day — Baseline (acum 34 zile)", 34, 2780, 64.0, 490, 72.1, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 60, Reps = 8, ExecutionSec = 30, RestTakenSec = 110, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 140 },
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 1, WeightKg = 20, Reps = 10, ExecutionSec = 31, RestTakenSec = 80, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 110 }
                }),
                BuildSession(privateAthlete, legsBackTemplatePrivate.Id, "Picioare & Spate — Baseline (acum 38 zile)", 38, 2600, 66.0, 450, 73.4, new List<WorkoutSet>
                {
                    new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 55, Reps = 8, ExecutionSec = 33, RestTakenSec = 105, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 120 },
                    new() { ExerciseId = latPulldown.Id, SetOrder = 1, WeightKg = 47.5, Reps = 10, ExecutionSec = 30, RestTakenSec = 80, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 110 }
                }),
                BuildSession(privateAthlete, armsShouldersPrivate.Id, "Deltoizi & Brațe — Baseline (acum 42 zile)", 42, 2320, 68.0, 410, 73.8, new List<WorkoutSet>
                {
                    new() { ExerciseId = ohp.Id, SetOrder = 1, WeightKg = 35, Reps = 10, ExecutionSec = 30, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 120 },
                    new() { ExerciseId = ezCurl.Id, SetOrder = 1, WeightKg = 25, Reps = 10, ExecutionSec = 28, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 95 }
                }),
                BuildSession(privateAthlete, fullBodyExpressPrivate.Id, "Full Body Start (acum 47 zile)", 47, 2500, 65.0, 430, 74.5, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 57.5, Reps = 8, ExecutionSec = 30, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 130 },
                    new() { ExerciseId = barbellRow.Id, SetOrder = 1, WeightKg = 50, Reps = 8, ExecutionSec = 30, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 115 }
                }),

                // ================= MARA (Public — S3: 2 sesiuni în ultimele 7 zile = 1.420 XP -> #4, doar 130 XP sub #3!) =================
                // + 8 sesiuni în zilele 9..28 cu progres clar pe toate cele 6 axe Radar (+2..3 nivele) + 3 sesiuni de acum >30 zile!
                BuildSession(publicAthlete, arenaTemplatePublic.Id, "Arena Full Power — Push & Legs", 2, 3300, 88.9, 740, 89.1, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 80, Reps = 8, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = true, IsTimerCompliant = true, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 80, Reps = 8, ExecutionSec = 33, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 190 },
                    new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 95, Reps = 8, ExecutionSec = 36, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 180 },
                    new() { ExerciseId = barbellSquat.Id, SetOrder = 2, WeightKg = 95, Reps = 8, ExecutionSec = 37, RestTakenSec = 92, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 180 },
                    new() { ExerciseId = barbellRow.Id, SetOrder = 1, WeightKg = 70, Reps = 10, ExecutionSec = 32, RestTakenSec = 85, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 195 },
                    new() { ExerciseId = plank.Id, SetOrder = 1, WeightKg = 50, Reps = 1, ExecutionSec = 60, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 }
                }),
                BuildSession(publicAthlete, arenaPullPublic.Id, "Arena Pull & Core", 4, 2950, 86.0, 680, 88.8, new List<WorkoutSet>
                {
                    new() { ExerciseId = ohp.Id, SetOrder = 1, WeightKg = 50, Reps = 8, ExecutionSec = 30, RestTakenSec = 85, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 180 },
                    new() { ExerciseId = pullUps.Id, SetOrder = 1, WeightKg = 75, Reps = 10, ExecutionSec = 34, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 220 },
                    new() { ExerciseId = cableCrunch.Id, SetOrder = 1, WeightKg = 40, Reps = 15, ExecutionSec = 30, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 }
                }),
                // Sesiuni zilele 9..28 ale Marei (nu intră în XP săptămânal, dar construiesc progresul clar pe 30 de zile în Radar!)
                BuildSession(publicAthlete, arenaLegsPublic.Id, "Arena Lower Strength", 9, 3200, 91.0, 760, 88.5, new List<WorkoutSet>
                {
                    new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 92.5, Reps = 8, ExecutionSec = 35, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = rdl.Id, SetOrder = 1, WeightKg = 80, Reps = 8, ExecutionSec = 33, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 210 },
                    new() { ExerciseId = legExtension.Id, SetOrder = 1, WeightKg = 60, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 240 },
                    new() { ExerciseId = legCurl.Id, SetOrder = 1, WeightKg = 50, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 240 }
                }),
                BuildSession(publicAthlete, arenaPushPublic.Id, "Arena Upper Push", 11, 2850, 88.0, 650, 88.3, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 77.5, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 380 },
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 1, WeightKg = 28, Reps = 10, ExecutionSec = 32, RestTakenSec = 75, IsPrOverload = true, IsTimerCompliant = true, XpAwardedSnapshot = 340 },
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 2, WeightKg = 28, Reps = 10, ExecutionSec = 32, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 340 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 1, WeightKg = 55, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 380 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 2, WeightKg = 55, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 380 },
                    new() { ExerciseId = lateralRaise.Id, SetOrder = 1, WeightKg = 14, Reps = 15, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 340 },
                    new() { ExerciseId = lateralRaise.Id, SetOrder = 2, WeightKg = 14, Reps = 15, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 340 }
                }),
                BuildSession(publicAthlete, arenaArmsPublic.Id, "Arena Arms & Conditioning", 14, 2500, 90.0, 540, 88.0, new List<WorkoutSet>
                {
                    new() { ExerciseId = ezCurl.Id, SetOrder = 1, WeightKg = 35, Reps = 10, ExecutionSec = 29, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 380 },
                    new() { ExerciseId = tricepsPushdown.Id, SetOrder = 1, WeightKg = 32.5, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 380 },
                    new() { ExerciseId = hammerCurl.Id, SetOrder = 1, WeightKg = 16, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 360 },
                    new() { ExerciseId = plank.Id, SetOrder = 1, WeightKg = 50, Reps = 1, ExecutionSec = 75, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 420 }
                }),
                BuildSession(publicAthlete, arenaMetabolicPublic.Id, "Arena Symmetry Balance", 17, 2700, 87.5, 610, 87.8, new List<WorkoutSet>
                {
                    new() { ExerciseId = cableRow.Id, SetOrder = 1, WeightKg = 60, Reps = 12, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = cableRow.Id, SetOrder = 2, WeightKg = 60, Reps = 12, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = latPulldown.Id, SetOrder = 1, WeightKg = 62.5, Reps = 10, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = latPulldown.Id, SetOrder = 2, WeightKg = 62.5, Reps = 10, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = legExtension.Id, SetOrder = 1, WeightKg = 57.5, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 320 },
                    new() { ExerciseId = cableCrunch.Id, SetOrder = 1, WeightKg = 37.5, Reps = 15, ExecutionSec = 29, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 380 }
                }),
                BuildSession(publicAthlete, arenaTemplatePublic.Id, "Arena Full Power — Push & Legs", 20, 3250, 89.0, 710, 87.5, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 77.5, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 77.5, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = chestPressMachine.Id, SetOrder = 1, WeightKg = 75, Reps = 10, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 1, WeightKg = 52.5, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = lunges.Id, SetOrder = 1, WeightKg = 24, Reps = 10, ExecutionSec = 32, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 320 },
                    new() { ExerciseId = legCurl.Id, SetOrder = 1, WeightKg = 47.5, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 320 }
                }),
                BuildSession(publicAthlete, arenaPullPublic.Id, "Arena Pull & Core", 23, 2900, 86.0, 640, 87.2, new List<WorkoutSet>
                {
                    new() { ExerciseId = tBarRow.Id, SetOrder = 1, WeightKg = 65, Reps = 10, ExecutionSec = 31, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = tBarRow.Id, SetOrder = 2, WeightKg = 65, Reps = 10, ExecutionSec = 31, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = pullUps.Id, SetOrder = 1, WeightKg = 72, Reps = 10, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = pullUps.Id, SetOrder = 2, WeightKg = 72, Reps = 10, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = barbellRow.Id, SetOrder = 1, WeightKg = 67.5, Reps = 10, ExecutionSec = 31, RestTakenSec = 85, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = facePull.Id, SetOrder = 1, WeightKg = 27.5, Reps = 15, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 360 },
                    new() { ExerciseId = cableCrunch.Id, SetOrder = 1, WeightKg = 37.5, Reps = 15, ExecutionSec = 30, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 420 }
                }),
                BuildSession(publicAthlete, arenaLegsPublic.Id, "Arena Lower Strength", 26, 3150, 90.0, 700, 86.9, new List<WorkoutSet>
                {
                    new() { ExerciseId = lunges.Id, SetOrder = 1, WeightKg = 22, Reps = 10, ExecutionSec = 32, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 340 },
                    new() { ExerciseId = legExtension.Id, SetOrder = 1, WeightKg = 55, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 320 },
                    new() { ExerciseId = legCurl.Id, SetOrder = 1, WeightKg = 45, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 320 },
                    new() { ExerciseId = plank.Id, SetOrder = 1, WeightKg = 50, Reps = 1, ExecutionSec = 70, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 420 }
                }),
                BuildSession(publicAthlete, arenaPushPublic.Id, "Arena Upper Push", 28, 2800, 85.0, 600, 86.7, new List<WorkoutSet>
                {
                    new() { ExerciseId = chestDips.Id, SetOrder = 1, WeightKg = 75, Reps = 10, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = chestDips.Id, SetOrder = 2, WeightKg = 75, Reps = 10, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 400 },
                    new() { ExerciseId = pecDeck.Id, SetOrder = 1, WeightKg = 50, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 420 },
                    new() { ExerciseId = cableRow.Id, SetOrder = 1, WeightKg = 57.5, Reps = 12, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 420 },
                    new() { ExerciseId = ohp.Id, SetOrder = 1, WeightKg = 47.5, Reps = 8, ExecutionSec = 30, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 380 },
                    new() { ExerciseId = tricepsPushdown.Id, SetOrder = 1, WeightKg = 30, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 380 },
                    new() { ExerciseId = ezCurl.Id, SetOrder = 1, WeightKg = 32.5, Reps = 10, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 380 }
                }),
                // Sesiuni de bază de acum >30 zile ale Marei
                BuildSession(publicAthlete, arenaTemplatePublic.Id, "Arena Baseline — Push & Legs (acum 34 zile)", 34, 3100, 84.0, 580, 84.5, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 72.5, Reps = 8, ExecutionSec = 31, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 160 },
                    new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 87.5, Reps = 8, ExecutionSec = 34, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 175 }
                }),
                BuildSession(publicAthlete, arenaPullPublic.Id, "Arena Baseline — Pull & Core (acum 39 zile)", 39, 2850, 86.0, 550, 84.1, new List<WorkoutSet>
                {
                    new() { ExerciseId = pullUps.Id, SetOrder = 1, WeightKg = 68, Reps = 10, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 165 },
                    new() { ExerciseId = plank.Id, SetOrder = 1, WeightKg = 50, Reps = 1, ExecutionSec = 60, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 150 }
                }),
                BuildSession(publicAthlete, arenaArmsPublic.Id, "Arena Baseline — Arms & Shoulders (acum 44 zile)", 44, 2450, 85.0, 510, 83.6, new List<WorkoutSet>
                {
                    new() { ExerciseId = ohp.Id, SetOrder = 1, WeightKg = 45, Reps = 8, ExecutionSec = 30, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 145 },
                    new() { ExerciseId = ezCurl.Id, SetOrder = 1, WeightKg = 30, Reps = 10, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 120 }
                }),

                // ================= RIVALI ARENA (Săptămâna curentă + Anomalie Leg Press S4) =================
                // #1 Ștefan Oprea: 2.340 XP săptămânal (include Presa la Picioare cu XP inflat!)
                BuildSession(rival1, null, "Titan Leg Press Overload", 1, 3450, 93.0, 1360, 95.2, new List<WorkoutSet>
                {
                    new() { ExerciseId = legPress.Id, SetOrder = 1, WeightKg = 250, Reps = 12, ExecutionSec = 38, RestTakenSec = 65, IsPrOverload = true, IsTimerCompliant = true, XpAwardedSnapshot = 531.0 },
                    new() { ExerciseId = legPress.Id, SetOrder = 2, WeightKg = 240, Reps = 12, ExecutionSec = 39, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 443.5 },
                    new() { ExerciseId = legPress.Id, SetOrder = 3, WeightKg = 230, Reps = 12, ExecutionSec = 36, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 425.0 }
                }),
                BuildSession(rival1, null, "Titan Upper Power", 3, 3100, 91.0, 980, 94.9, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 105, Reps = 8, ExecutionSec = 34, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 115.5 },
                    new() { ExerciseId = barbellRow.Id, SetOrder = 1, WeightKg = 90, Reps = 10, ExecutionSec = 33, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 128.7 }
                }),

                // #2 Bianca Moldovan: 1.980 XP săptămânal
                BuildSession(rival2, null, "Prime Lower Strength", 1, 3200, 95.0, 1120, 96.3, new List<WorkoutSet>
                {
                    new() { ExerciseId = legPress.Id, SetOrder = 1, WeightKg = 210, Reps = 12, ExecutionSec = 36, RestTakenSec = 60, IsPrOverload = true, IsTimerCompliant = true, XpAwardedSnapshot = 446.0 },
                    new() { ExerciseId = legPress.Id, SetOrder = 2, WeightKg = 200, Reps = 12, ExecutionSec = 37, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 369.6 },
                    new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 85, Reps = 8, ExecutionSec = 34, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 104.7 }
                }),
                BuildSession(rival2, null, "Prime Upper Balance", 4, 2800, 94.0, 860, 95.9, new List<WorkoutSet>
                {
                    new() { ExerciseId = inclineDbPress.Id, SetOrder = 1, WeightKg = 24, Reps = 10, ExecutionSec = 32, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 30.4 },
                    new() { ExerciseId = latPulldown.Id, SetOrder = 1, WeightKg = 57.5, Reps = 10, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 66.4 }
                }),

                // #3 Tudor Nistor: 1.550 XP săptămânal (Ținta directă de depășit de Mara în S3!)
                BuildSession(rival3, null, "Iron Push & Leg Press", 2, 3050, 87.0, 910, 88.1, new List<WorkoutSet>
                {
                    new() { ExerciseId = legPress.Id, SetOrder = 1, WeightKg = 225, Reps = 10, ExecutionSec = 35, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 346.5 },
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 85, Reps = 8, ExecutionSec = 32, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 93.5 }
                }),
                BuildSession(rival3, null, "Iron Pull Heavy", 5, 2900, 85.0, 640, 87.8, new List<WorkoutSet>
                {
                    new() { ExerciseId = barbellRow.Id, SetOrder = 1, WeightKg = 75, Reps = 10, ExecutionSec = 33, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 107.2 }
                }),

                // #5..#12 Rivali Arena
                BuildSession(rival5, null, "Symmetry Full Body", 2, 2750, 92.0, 1290, 94.3, new List<WorkoutSet>
                {
                    new() { ExerciseId = rdl.Id, SetOrder = 1, WeightKg = 80, Reps = 10, ExecutionSec = 34, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 118.8 },
                    new() { ExerciseId = pullUps.Id, SetOrder = 1, WeightKg = 68, Reps = 10, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 101.0 }
                }),
                BuildSession(rival6, null, "Upper Strength Mix", 2, 2900, 84.0, 1180, 86.2, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 82.5, Reps = 8, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 90.7 },
                    new() { ExerciseId = tBarRow.Id, SetOrder = 1, WeightKg = 70, Reps = 10, ExecutionSec = 33, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 96.2 }
                }),
                BuildSession(rival7, null, "Volt Tempo Circuit", 1, 2650, 94.0, 1050, 92.8, new List<WorkoutSet>
                {
                    new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 80, Reps = 10, ExecutionSec = 35, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 123.2 },
                    new() { ExerciseId = ohp.Id, SetOrder = 1, WeightKg = 42.5, Reps = 10, ExecutionSec = 31, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 58.4 }
                }),
                BuildSession(rival8, null, "Power Chest & Back", 3, 2850, 82.0, 960, 84.1, new List<WorkoutSet>
                {
                    new() { ExerciseId = chestDips.Id, SetOrder = 1, WeightKg = 80, Reps = 10, ExecutionSec = 31, RestTakenSec = 85, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 110.0 }
                }),
                BuildSession(rival9, null, "Core & Lower Flow", 2, 2500, 91.0, 870, 91.2, new List<WorkoutSet>
                {
                    new() { ExerciseId = lunges.Id, SetOrder = 1, WeightKg = 20, Reps = 12, ExecutionSec = 32, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 31.7 },
                    new() { ExerciseId = plank.Id, SetOrder = 1, WeightKg = 50, Reps = 1, ExecutionSec = 70, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 77.0 }
                }),
                BuildSession(rival10, null, "Grind Push Session", 3, 2600, 79.0, 760, 81.4, new List<WorkoutSet>
                {
                    new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 72.5, Reps = 8, ExecutionSec = 31, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 79.7 }
                }),
                BuildSession(rival11, null, "Balanced Full Body", 4, 2450, 88.0, 640, 89.0, new List<WorkoutSet>
                {
                    new() { ExerciseId = legCurl.Id, SetOrder = 1, WeightKg = 40, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 50.2 }
                }),
                BuildSession(rival12, null, "Novice Foundation", 5, 2200, 76.0, 510, 78.2, new List<WorkoutSet>
                {
                    new() { ExerciseId = chestPressMachine.Id, SetOrder = 1, WeightKg = 50, Reps = 10, ExecutionSec = 29, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 57.7 },
                    new() { ExerciseId = legExtension.Id, SetOrder = 1, WeightKg = 45, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 53.5 }
                })
            };

            await _db.WorkoutSessions.AddRangeAsync(historicalSessions, ct);
            await _db.SaveChangesAsync(ct);

            await transaction.CommitAsync(ct);
        }
        catch
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
    }
}
