using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MangaScanlationStudio.Migrations
{
    /// <inheritdoc />
    public partial class AddCreditsToPanel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "CreditsHeight",
                table: "Panels",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CreditsWidth",
                table: "Panels",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CreditsX",
                table: "Panels",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CreditsY",
                table: "Panels",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsCreditsConfirmed",
                table: "Panels",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CreditsHeight",
                table: "Panels");

            migrationBuilder.DropColumn(
                name: "CreditsWidth",
                table: "Panels");

            migrationBuilder.DropColumn(
                name: "CreditsX",
                table: "Panels");

            migrationBuilder.DropColumn(
                name: "CreditsY",
                table: "Panels");

            migrationBuilder.DropColumn(
                name: "IsCreditsConfirmed",
                table: "Panels");
        }
    }
}
