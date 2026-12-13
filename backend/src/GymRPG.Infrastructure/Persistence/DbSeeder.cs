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

        // 2. Catalog Exercises (20 exerciții biomecanice pe toate cele 6 grupe)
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

        // Spate (2)
        var pullUps = CreateEx("Tracțiuni la bară", "Exercițiu compus fundamental pentru lățimea spatelui.", 1.35, 90, false, "back_pullup", 2, 5);
        var barbellRow = CreateEx("Ramat cu bara (Barbell Row)", "Dezvoltă grosimea spatelui și stabilitatea trunchiului.", 1.30, 90, false, "back_row", 2, 5, 6);
        var latPulldown = CreateEx("Tracțiuni la helcometru (Lat Pulldown)", "Alternativă controlată pentru marele dorsal.", 1.05, 75, false, "back_pulldown", 2, 5);
        var cableRow = CreateEx("Ramat la cablu din șezut", "Exercițiu controlat pentru zona mediană a spatelui.", 1.00, 75, false, "back_cable", 2, 5);

        // Picioare (3)
        var barbellSquat = CreateEx("Genuflexiuni cu bara (Barbell Squat)", "Exercițiu rege compus pentru întregul tren inferior.", 1.40, 90, false, "legs_squat", 3, 6, 2);
        // Intenționat supraevaluat (Ci = 1.40, pauză 60s, fără grupe secundare) pentru Scenariul 4 (Calibrare Biomecanică)!
        var legPress = CreateEx("Presă la Picioare (Leg Press)", "Exercițiu la aparat pentru cvadriceps și fesieri (necesită calibrare Ci).", 1.40, 60, false, "legs_press", 3);
        var rdl = CreateEx("Îndreptări Românești (RDL)", "Accent pe lanțul posterior: biceps femural, fesieri și lombari.", 1.35, 90, false, "legs_rdl", 3, 2);
        var legExtension = CreateEx("Extensii cvadriceps la aparat", "Izolare precisă pentru cvadriceps.", 0.90, 60, false, "legs_ext", 3);
        var lunges = CreateEx("Fandări cu gantere", "Exercițiu unilateral pentru echilibru și forță în picioare.", 1.20, 75, false, "legs_lunge", 3, 6);

        // Umeri (4)
        var ohp = CreateEx("Împins militar deasupra capului (OHP)", "Exercițiu compus pentru deltoizi și triceps.", 1.25, 90, false, "shoulders_ohp", 4, 5, 6);
        var lateralRaise = CreateEx("Ridicări laterale cu gantere", "Izolare pentru deltoidul median.", 0.90, 60, false, "shoulders_lat", 4);
        var facePull = CreateEx("Face Pull la cablu", "Deltoid posterior și sănătatea articulației umărului.", 0.85, 60, false, "shoulders_rear", 4, 2);

        // Brațe (5)
        var ezCurl = CreateEx("Flexii biceps cu bara EZ", "Exercițiu clasic de izolare pentru biceps.", 0.95, 60, false, "arms_biceps", 5);
        var tricepsPushdown = CreateEx("Extensii triceps la cablu", "Izolare eficientă pentru triceps.", 0.90, 60, false, "arms_triceps", 5);

        // Abdomen (6)
        var plank = CreateEx("Planșă izometrică (Plank)", "Exercițiu izometric cronometrat pentru stabilitatea trunchiului.", 1.00, 60, true, "abs_plank", 6, 4);
        var cableCrunch = CreateEx("Abdomene la cablu (Cable Crunch)", "Flexie cu rezistență progresivă pentru dreptul abdominal.", 0.95, 60, false, "abs_crunch", 6);

        var allExercises = new[]
        {
            benchPress, inclineDbPress, chestPressMachine, pecDeck,
            pullUps, barbellRow, latPulldown, cableRow,
            barbellSquat, legPress, rdl, legExtension, lunges,
            ohp, lateralRaise, facePull,
            ezCurl, tricepsPushdown,
            plank, cableCrunch
        };
        await _db.Exercises.AddRangeAsync(allExercises, ct);
        await _db.SaveChangesAsync(ct);

        // 3. Catalog SymbolicBadges (10 recompense specifice din Secțiunea 3.5)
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

        // Helper pentru crearea utilizatorilor demo (toți au parola Demo123!)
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
                CreatedAtUtc = DateTime.UtcNow.AddDays(-45)
            };
            u.PasswordHash = _passwordHasher.HashPassword(u, "Demo123!");
            return u;
        }

        // 4. Utilizatori Demo pentru toate cele 4 scenarii
        var privateAthlete = CreateUser("andrei.privat", "sportiv.privat@gymrpg.ro", "Andrei Popescu", UserRole.Athlete, ProfileVisibility.Private, AvatarTier.NoviceBorder, 3, 5);
        var trainerMihai = CreateUser("coach.mihai", "antrenor@gymrpg.ro", "Mihai Ionescu", UserRole.Trainer, ProfileVisibility.Public, AvatarTier.GoldSpartanAura, 0, 0);
        var trainerElena = CreateUser("coach.elena", "antrenor2@gymrpg.ro", "Elena Radu", UserRole.Trainer, ProfileVisibility.Public, AvatarTier.SilverAthlete, 0, 0);
        var publicAthlete = CreateUser("alex.arena", "sportiv.public@gymrpg.ro", "Alexandru Dumitrescu", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.SilverAthlete, 5, 7);
        var adminUser = CreateUser("admin.gymrpg", "admin@gymrpg.ro", "Administrator GymRPG", UserRole.Admin, ProfileVisibility.Private, AvatarTier.GoldSpartanAura, 0, 0);

        // 5 rivali competitivi pentru clasamentul public din Scenariul 3
        var rival1 = CreateUser("vlad.titan", "vlad@gymrpg.ro", "Vlad Marinescu", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.GoldSpartanAura, 10, 12);
        var rival2 = CreateUser("diana.fit", "diana@gymrpg.ro", "Diana Stanciu", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.GoldSpartanAura, 8, 9);
        var rival3 = CreateUser("cristi.iron", "cristi@gymrpg.ro", "Cristian Gheorghe", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.SilverAthlete, 6, 6);
        var rival5 = CreateUser("ioana.strong", "ioana@gymrpg.ro", "Ioana Petrescu", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.SilverAthlete, 4, 5);
        var rival6 = CreateUser("matei.lift", "matei@gymrpg.ro", "Matei Vasilescu", UserRole.Athlete, ProfileVisibility.Public, AvatarTier.NoviceBorder, 2, 4);

        var allUsers = new[] { privateAthlete, trainerMihai, trainerElena, publicAthlete, adminUser, rival1, rival2, rival3, rival5, rival6 };
        await _db.Users.AddRangeAsync(allUsers, ct);
        await _db.SaveChangesAsync(ct);

        // Helper pentru popularea progresului RPG pe cele 6 grupe (formula exactă din Secțiunea 3.4)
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

        // Sportiv privat (S1 & S2): asimetrie clară (Piept/Brațe/Umeri sus, Spate & Picioare neglijate -> Sym ~68%, la o sesiune de Level Up pe Picioare/Spate)
        await SeedMuscleProgressAsync(privateAthlete, new[] { 19500, 5350, 3650, 14000, 16500, 9500 });
        // Sportiv public (S3): bine dezvoltat și echilibrat (~88% simetrie), gata de urcare în clasament
        await SeedMuscleProgressAsync(publicAthlete, new[] { 24500, 22000, 18500, 21000, 23000, 19500 });
        // Rivali clasament public
        await SeedMuscleProgressAsync(rival1, new[] { 34000, 32500, 31000, 29500, 30000, 28000 }); // Sym ~95%
        await SeedMuscleProgressAsync(rival2, new[] { 27500, 28000, 29000, 26000, 25000, 27000 }); // Sym ~96%
        await SeedMuscleProgressAsync(rival3, new[] { 26000, 21000, 17500, 22500, 24000, 18000 }); // Sym ~87%
        await SeedMuscleProgressAsync(rival5, new[] { 18000, 17500, 19000, 16500, 16000, 17000 }); // Sym ~94%
        await SeedMuscleProgressAsync(rival6, new[] { 14500, 11000, 9000, 12000, 13000, 8500 });   // Sym ~82%

        // Insigne inițiale pentru sportivi (ca vitrina să arate bogat, dar să mai rămână de deblocat în S1/S3)
        var badgeByCode = badges.ToDictionary(b => b.Code);
        await _db.UserBadges.AddRangeAsync(new[]
        {
            new UserBadge { UserId = privateAthlete.Id, BadgeId = badgeByCode["PECTORAL_TITAN_1"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-12) },
            new UserBadge { UserId = publicAthlete.Id, BadgeId = badgeByCode["PECTORAL_TITAN_1"].Id, IsEquipped = false, UnlockedAtUtc = DateTime.UtcNow.AddDays(-20) },
            new UserBadge { UserId = publicAthlete.Id, BadgeId = badgeByCode["TITAN_SIMETRIC"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-8) },
            new UserBadge { UserId = publicAthlete.Id, BadgeId = badgeByCode["FLACARA_4"].Id, IsEquipped = false, UnlockedAtUtc = DateTime.UtcNow.AddDays(-5) },
            new UserBadge { UserId = rival1.Id, BadgeId = badgeByCode["ARMONIE_COMPLETA"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-10) },
            new UserBadge { UserId = rival2.Id, BadgeId = badgeByCode["MAESTRU_METRONOM"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-9) },
            new UserBadge { UserId = rival3.Id, BadgeId = badgeByCode["PECTORAL_TITAN_2"].Id, IsEquipped = true, UnlockedAtUtc = DateTime.UtcNow.AddDays(-6) }
        }, ct);

        // 5. Șabloane de antrenament (CF5)
        var pushTemplatePrivate = new WorkoutTemplate
        {
            UserId = privateAthlete.Id,
            Name = "Push Day — Piept, Umeri & Triceps",
            Description = "Rutina rapidă de forță și hipertrofie pentru partea superioară.",
            Exercises = new List<TemplateExercise>
            {
                new() { ExerciseId = benchPress.Id, SortOrder = 1, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new() { ExerciseId = inclineDbPress.Id, SortOrder = 2, TargetSets = 3, TargetReps = 10, RestSec = 75 },
                new() { ExerciseId = ohp.Id, SortOrder = 3, TargetSets = 3, TargetReps = 10, RestSec = 75 },
                new() { ExerciseId = tricepsPushdown.Id, SortOrder = 4, TargetSets = 3, TargetReps = 12, RestSec = 60 }
            }
        };

        var legsBackTemplatePrivate = new WorkoutTemplate
        {
            UserId = privateAthlete.Id,
            Name = "Corectare Simetrie — Picioare & Spate",
            Description = "Rutină dedicată recuperării grupelor musculare rămase în urmă.",
            Exercises = new List<TemplateExercise>
            {
                new() { ExerciseId = barbellSquat.Id, SortOrder = 1, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new() { ExerciseId = rdl.Id, SortOrder = 2, TargetSets = 3, TargetReps = 10, RestSec = 90 },
                new() { ExerciseId = latPulldown.Id, SortOrder = 3, TargetSets = 3, TargetReps = 10, RestSec = 75 },
                new() { ExerciseId = cableRow.Id, SortOrder = 4, TargetSets = 3, TargetReps = 12, RestSec = 75 }
            }
        };

        var arenaTemplatePublic = new WorkoutTemplate
        {
            UserId = publicAthlete.Id,
            Name = "Arena Full Power — Push & Legs",
            Description = "Antrenament echilibrat pentru XP maxim și simetrie peste 90%.",
            Exercises = new List<TemplateExercise>
            {
                new() { ExerciseId = benchPress.Id, SortOrder = 1, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new() { ExerciseId = barbellSquat.Id, SortOrder = 2, TargetSets = 3, TargetReps = 8, RestSec = 90 },
                new() { ExerciseId = barbellRow.Id, SortOrder = 3, TargetSets = 3, TargetReps = 10, RestSec = 90 },
                new() { ExerciseId = plank.Id, SortOrder = 4, TargetSets = 2, TargetReps = 60, RestSec = 60 }
            }
        };

        await _db.WorkoutTemplates.AddRangeAsync(new[] { pushTemplatePrivate, legsBackTemplatePrivate, arenaTemplatePublic }, ct);

        // 6. Misiuni personale (PersonalQuests — Self-Gamification pentru S1 & S2)
        await _db.PersonalQuests.AddRangeAsync(new[]
        {
            new PersonalQuest
            {
                UserId = privateAthlete.Id,
                Title = "Depășește 3.200 kg volum la Piept",
                Description = "Acumulează cel puțin 3.200 kg la exercițiile de Piept în această săptămână.",
                Type = QuestType.Volume,
                MuscleGroupId = 1,
                TargetValue = 3200,
                CurrentProgress = 1800,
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
                Description = "Ajungi la 4 antrenamente consecutive fără pauză mai mare de 4 zile.",
                Type = QuestType.Streak,
                TargetValue = 4,
                CurrentProgress = 3,
                XpReward = 200,
                IsCompleted = false
            },
            new PersonalQuest
            {
                UserId = publicAthlete.Id,
                Title = "Asaltul Podiumului (+500 XP săptămânal)",
                Description = "Menține ritmul competitiv cu >90% respectare a cronometrului.",
                Type = QuestType.Timer,
                TargetValue = 90,
                CurrentProgress = 82,
                XpReward = 200,
                IsCompleted = false
            }
        }, ct);

        // 7. Sesiuni istorice (ultimele 30 de zile) pentru:
        //    - Pre-completare istorică CF4 (S1 & S3)
        //    - Comparație Radar curent vs. acum 30 zile & timer compliance ~68% (S2)
        //    - Clasament săptămânal XP unde sportiv.public e exact pe #4 cu 1.380 XP, la 120 XP sub #3 (1.500 XP) (S3)
        //    - Anomalia de XP mediu la Presă la Picioare în Panoul Admin (S4)
        var now = DateTime.UtcNow;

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
            // Sportiv privat — sesiune Push Day acum 5 zile (furnizează valorile pre-completate CF4 pentru S1!)
            BuildSession(privateAthlete, pushTemplatePrivate.Id, "Push Day — Piept, Umeri & Triceps", 5, 2940, 66.7, 680, 66.4, new List<WorkoutSet>
            {
                new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 70, Reps = 8, ExecutionSec = 32, RestTakenSec = 115, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 70 },
                new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 70, Reps = 8, ExecutionSec = 34, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 77 },
                new() { ExerciseId = benchPress.Id, SetOrder = 3, WeightKg = 72.5, Reps = 6, ExecutionSec = 30, RestTakenSec = 130, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 54.4 },
                new() { ExerciseId = inclineDbPress.Id, SetOrder = 1, WeightKg = 24, Reps = 10, ExecutionSec = 35, RestTakenSec = 80, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 30.4 },
                new() { ExerciseId = inclineDbPress.Id, SetOrder = 2, WeightKg = 24, Reps = 10, ExecutionSec = 36, RestTakenSec = 78, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 30.4 },
                new() { ExerciseId = inclineDbPress.Id, SetOrder = 3, WeightKg = 24, Reps = 9, ExecutionSec = 34, RestTakenSec = 110, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 24.8 },
                new() { ExerciseId = ohp.Id, SetOrder = 1, WeightKg = 40, Reps = 10, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 55 },
                new() { ExerciseId = ohp.Id, SetOrder = 2, WeightKg = 40, Reps = 9, ExecutionSec = 30, RestTakenSec = 125, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 45 },
                new() { ExerciseId = tricepsPushdown.Id, SetOrder = 1, WeightKg = 25, Reps = 12, ExecutionSec = 28, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 29.7 },
                new() { ExerciseId = tricepsPushdown.Id, SetOrder = 2, WeightKg = 25, Reps = 12, ExecutionSec = 29, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 29.7 }
            }),
            // Sportiv privat — sesiune Brațe/Piept acum 12 zile (evidențiază neglijarea Picioarelor/Spate și pauze lungi)
            BuildSession(privateAthlete, pushTemplatePrivate.Id, "Upper Focus — Piept & Brațe", 12, 3100, 70.0, 590, 67.2, new List<WorkoutSet>
            {
                new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 67.5, Reps = 8, ExecutionSec = 30, RestTakenSec = 92, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 74.2 },
                new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 67.5, Reps = 8, ExecutionSec = 31, RestTakenSec = 120, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 67.5 },
                new() { ExerciseId = ezCurl.Id, SetOrder = 1, WeightKg = 30, Reps = 10, ExecutionSec = 28, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 31.3 },
                new() { ExerciseId = ezCurl.Id, SetOrder = 2, WeightKg = 30, Reps = 10, ExecutionSec = 29, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 28.5 }
            }),
            // Sportiv privat — o singură sesiune ușoară de picioare acum 24 zile (arată neglijarea Picioarelor pe ultimele 3 săptămâni!)
            BuildSession(privateAthlete, legsBackTemplatePrivate.Id, "Picioare & Spate (rar)", 24, 2400, 65.0, 410, 69.0, new List<WorkoutSet>
            {
                new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 60, Reps = 8, ExecutionSec = 34, RestTakenSec = 125, IsPrOverload = false, IsTimerCompliant = false, XpAwardedSnapshot = 67.2 },
                new() { ExerciseId = barbellSquat.Id, SetOrder = 2, WeightKg = 60, Reps = 8, ExecutionSec = 35, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 73.9 },
                new() { ExerciseId = latPulldown.Id, SetOrder = 1, WeightKg = 50, Reps = 10, ExecutionSec = 30, RestTakenSec = 80, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 57.7 }
            }),

            // Sportiv public (S3) — 2 sesiuni în săptămâna curentă = 1.380 XP (Locul #4, doar 120 XP sub #3!)
            BuildSession(publicAthlete, arenaTemplatePublic.Id, "Arena Full Power — Push & Legs", 2, 3300, 88.9, 720, 88.2, new List<WorkoutSet>
            {
                new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 80, Reps = 8, ExecutionSec = 32, RestTakenSec = 90, IsPrOverload = true, IsTimerCompliant = true, XpAwardedSnapshot = 101.2 },
                new() { ExerciseId = benchPress.Id, SetOrder = 2, WeightKg = 80, Reps = 8, ExecutionSec = 33, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 88.0 },
                new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 95, Reps = 8, ExecutionSec = 36, RestTakenSec = 95, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 117.0 },
                new() { ExerciseId = barbellSquat.Id, SetOrder = 2, WeightKg = 95, Reps = 8, ExecutionSec = 37, RestTakenSec = 92, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 117.0 },
                new() { ExerciseId = barbellRow.Id, SetOrder = 1, WeightKg = 70, Reps = 10, ExecutionSec = 32, RestTakenSec = 85, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 100.1 },
                new() { ExerciseId = plank.Id, SetOrder = 1, WeightKg = 50, Reps = 1, ExecutionSec = 60, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 66.0 }
            }),
            BuildSession(publicAthlete, arenaTemplatePublic.Id, "Arena Hypertrophy Session", 4, 2950, 85.0, 660, 87.9, new List<WorkoutSet>
            {
                new() { ExerciseId = ohp.Id, SetOrder = 1, WeightKg = 50, Reps = 8, ExecutionSec = 30, RestTakenSec = 85, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 55.0 },
                new() { ExerciseId = pullUps.Id, SetOrder = 1, WeightKg = 75, Reps = 10, ExecutionSec = 34, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 111.4 }
            }),

            // Rivali săptămâna curentă (S3) + utilizare intensă Presă la Picioare pentru anomalia Admin (S4)!
            // #1 Vlad: 2.150 XP săptămânal (include Presa la Picioare cu XP inflat!)
            BuildSession(rival1, null, "Titan Leg Press Overload", 1, 3400, 92.0, 1250, 95.1, new List<WorkoutSet>
            {
                new() { ExerciseId = legPress.Id, SetOrder = 1, WeightKg = 240, Reps = 12, ExecutionSec = 38, RestTakenSec = 65, IsPrOverload = true, IsTimerCompliant = true, XpAwardedSnapshot = 510.0 },
                new() { ExerciseId = legPress.Id, SetOrder = 2, WeightKg = 240, Reps = 12, ExecutionSec = 39, RestTakenSec = 62, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 443.5 },
                new() { ExerciseId = legPress.Id, SetOrder = 3, WeightKg = 220, Reps = 12, ExecutionSec = 36, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 406.5 }
            }),
            BuildSession(rival1, null, "Titan Upper Power", 3, 3100, 91.0, 900, 94.8, new List<WorkoutSet>
            {
                new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 100, Reps = 8, ExecutionSec = 34, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 110.0 },
                new() { ExerciseId = barbellRow.Id, SetOrder = 1, WeightKg = 85, Reps = 10, ExecutionSec = 33, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 121.5 }
            }),

            // #2 Diana: 1.820 XP săptămânal
            BuildSession(rival2, null, "Lower Body Strength", 1, 3200, 95.0, 1020, 96.2, new List<WorkoutSet>
            {
                new() { ExerciseId = legPress.Id, SetOrder = 1, WeightKg = 200, Reps = 12, ExecutionSec = 36, RestTakenSec = 60, IsPrOverload = true, IsTimerCompliant = true, XpAwardedSnapshot = 425.0 },
                new() { ExerciseId = legPress.Id, SetOrder = 2, WeightKg = 200, Reps = 12, ExecutionSec = 37, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 369.6 },
                new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 85, Reps = 8, ExecutionSec = 34, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 104.7 }
            }),
            BuildSession(rival2, null, "Upper Balance", 4, 2800, 94.0, 800, 95.8, new List<WorkoutSet>
            {
                new() { ExerciseId = inclineDbPress.Id, SetOrder = 1, WeightKg = 22, Reps = 10, ExecutionSec = 32, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 27.8 },
                new() { ExerciseId = latPulldown.Id, SetOrder = 1, WeightKg = 55, Reps = 10, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 63.5 }
            }),

            // #3 Cristian: 1.500 XP săptămânal (Ținta directă de depășit în S3!)
            BuildSession(rival3, null, "Iron Push & Leg Press", 2, 3050, 86.0, 880, 87.1, new List<WorkoutSet>
            {
                new() { ExerciseId = legPress.Id, SetOrder = 1, WeightKg = 220, Reps = 10, ExecutionSec = 35, RestTakenSec = 65, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 338.8 },
                new() { ExerciseId = benchPress.Id, SetOrder = 1, WeightKg = 85, Reps = 8, ExecutionSec = 32, RestTakenSec = 88, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 93.5 }
            }),
            BuildSession(rival3, null, "Iron Pull", 5, 2900, 84.0, 620, 86.8, new List<WorkoutSet>
            {
                new() { ExerciseId = barbellRow.Id, SetOrder = 1, WeightKg = 75, Reps = 10, ExecutionSec = 33, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 107.2 }
            }),

            // #5 Ioana: 1.120 XP săptămânal
            BuildSession(rival5, null, "Symmetry Full Body", 2, 2750, 91.0, 1120, 94.2, new List<WorkoutSet>
            {
                new() { ExerciseId = barbellSquat.Id, SetOrder = 1, WeightKg = 70, Reps = 10, ExecutionSec = 35, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 107.8 },
                new() { ExerciseId = rdl.Id, SetOrder = 1, WeightKg = 65, Reps = 10, ExecutionSec = 34, RestTakenSec = 90, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 96.5 }
            }),

            // #6 Matei: 890 XP săptămânal
            BuildSession(rival6, null, "Starter Strength", 3, 2500, 78.0, 890, 82.0, new List<WorkoutSet>
            {
                new() { ExerciseId = chestPressMachine.Id, SetOrder = 1, WeightKg = 60, Reps = 10, ExecutionSec = 30, RestTakenSec = 75, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 69.3 },
                new() { ExerciseId = legExtension.Id, SetOrder = 1, WeightKg = 45, Reps = 12, ExecutionSec = 28, RestTakenSec = 60, IsPrOverload = false, IsTimerCompliant = true, XpAwardedSnapshot = 53.5 }
            })
        };

        await _db.WorkoutSessions.AddRangeAsync(historicalSessions, ct);
        await _db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        }
        catch
        {
            await transaction.RollbackAsync(CancellationToken.None);
            throw;
        }
    }
}
