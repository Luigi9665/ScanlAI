using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MangaScanlationStudio.Migrations
{
    /// <inheritdoc />
    public partial class addSeries : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Title",
                table: "Chapters");

            migrationBuilder.AddColumn<int>(
                name: "SeriesId",
                table: "GlossaryTerms",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "SeriesId",
                table: "Chapters",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "Series",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Title = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    Description = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    CoverImagePath = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Series", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GlossaryTerms_SeriesId",
                table: "GlossaryTerms",
                column: "SeriesId");

            migrationBuilder.CreateIndex(
                name: "IX_Chapters_SeriesId",
                table: "Chapters",
                column: "SeriesId");

            migrationBuilder.AddForeignKey(
                name: "FK_Chapters_Series_SeriesId",
                table: "Chapters",
                column: "SeriesId",
                principalTable: "Series",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_GlossaryTerms_Series_SeriesId",
                table: "GlossaryTerms",
                column: "SeriesId",
                principalTable: "Series",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Chapters_Series_SeriesId",
                table: "Chapters");

            migrationBuilder.DropForeignKey(
                name: "FK_GlossaryTerms_Series_SeriesId",
                table: "GlossaryTerms");

            migrationBuilder.DropTable(
                name: "Series");

            migrationBuilder.DropIndex(
                name: "IX_GlossaryTerms_SeriesId",
                table: "GlossaryTerms");

            migrationBuilder.DropIndex(
                name: "IX_Chapters_SeriesId",
                table: "Chapters");

            migrationBuilder.DropColumn(
                name: "SeriesId",
                table: "GlossaryTerms");

            migrationBuilder.DropColumn(
                name: "SeriesId",
                table: "Chapters");

            migrationBuilder.AddColumn<string>(
                name: "Title",
                table: "Chapters",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");
        }
    }
}
