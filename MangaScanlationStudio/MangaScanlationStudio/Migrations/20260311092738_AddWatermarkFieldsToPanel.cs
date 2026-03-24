using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MangaScanlationStudio.Migrations
{
    /// <inheritdoc />
    public partial class AddWatermarkFieldsToPanel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "WatermarkHeight",
                table: "Panels",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "WatermarkSource",
                table: "Panels",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "WatermarkWidth",
                table: "Panels",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "WatermarkX",
                table: "Panels",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "WatermarkY",
                table: "Panels",
                type: "int",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "WatermarkHeight",
                table: "Panels");

            migrationBuilder.DropColumn(
                name: "WatermarkSource",
                table: "Panels");

            migrationBuilder.DropColumn(
                name: "WatermarkWidth",
                table: "Panels");

            migrationBuilder.DropColumn(
                name: "WatermarkX",
                table: "Panels");

            migrationBuilder.DropColumn(
                name: "WatermarkY",
                table: "Panels");
        }
    }
}
