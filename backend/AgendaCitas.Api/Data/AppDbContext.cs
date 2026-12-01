using AgendaCitas.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaCitas.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Servicio> Servicios => Set<Servicio>();
    public DbSet<HorarioAtencion> HorariosAtencion => Set<HorarioAtencion>();
    public DbSet<DiaNoLaborable> DiasNoLaborables => Set<DiaNoLaborable>();
    public DbSet<Cita> Citas => Set<Cita>();
    public DbSet<AgendaDia> AgendaDias => Set<AgendaDia>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // Todas las fechas se guardan en la hora local del negocio (sin zona horaria).
        configurationBuilder.Properties<DateTime>().HaveColumnType("timestamp without time zone");
        configurationBuilder.Properties<decimal>().HavePrecision(10, 2);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Usuario>(e =>
        {
            e.ToTable("Usuarios");
            e.HasIndex(u => u.Correo).IsUnique();
            e.Property(u => u.Nombre).IsRequired();
            e.Property(u => u.Correo).IsRequired();
            e.Property(u => u.PasswordHash).IsRequired();
            e.Property(u => u.Rol).HasConversion<string>().HasMaxLength(20);
        });

        modelBuilder.Entity<Servicio>(e =>
        {
            e.ToTable("Servicios", t =>
            {
                t.HasCheckConstraint("CK_Servicios_Duracion", "\"DuracionMinutos\" > 0");
                t.HasCheckConstraint("CK_Servicios_Precio", "\"Precio\" >= 0");
            });
            e.Property(s => s.Nombre).IsRequired();
            e.HasIndex(s => s.Activo);
        });

        modelBuilder.Entity<HorarioAtencion>(e =>
        {
            e.ToTable("HorariosAtencion", t =>
                t.HasCheckConstraint("CK_Horarios_Rango", "\"HoraCierre\" > \"HoraApertura\""));
            e.HasIndex(h => h.DiaSemana).IsUnique();
        });

        modelBuilder.Entity<DiaNoLaborable>(e =>
        {
            e.ToTable("DiasNoLaborables");
            e.HasIndex(d => d.Fecha).IsUnique();
        });

        modelBuilder.Entity<Cita>(e =>
        {
            e.ToTable("Citas", t =>
                t.HasCheckConstraint("CK_Citas_Rango", "\"FechaHoraFin\" > \"FechaHoraInicio\""));

            // Relaciones uno a muchos: un usuario tiene muchas citas y un servicio tiene muchas citas.
            e.HasOne(c => c.Usuario)
                .WithMany(u => u.Citas)
                .HasForeignKey(c => c.UsuarioId)
                .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(c => c.Servicio)
                .WithMany(s => s.Citas)
                .HasForeignKey(c => c.ServicioId)
                .OnDelete(DeleteBehavior.Restrict);

            e.Property(c => c.Estado).HasConversion<string>().HasMaxLength(20);

            // Índices en los campos de consulta frecuente (fecha de la cita y usuario).
            e.HasIndex(c => c.FechaHoraInicio);
            e.HasIndex(c => new { c.UsuarioId, c.FechaHoraInicio });
            e.HasIndex(c => c.Estado);

            // Control de concurrencia optimista con la versión de fila de PostgreSQL (xmin).
            e.Property(c => c.Version).IsRowVersion();
        });

        modelBuilder.Entity<AgendaDia>(e =>
        {
            e.ToTable("AgendaDias");
            e.HasKey(a => a.Fecha);
            e.Property(a => a.Version).IsRowVersion();
        });
    }
}
