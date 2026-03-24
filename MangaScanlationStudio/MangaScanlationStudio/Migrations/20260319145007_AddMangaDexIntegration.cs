using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MangaScanlationStudio.Migrations
{
    /// <inheritdoc />
    public partial class AddMangaDexIntegration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_TextBlocks_Panels_PanelId",
                table: "TextBlocks");

            migrationBuilder.AlterColumn<string>(
                name: "Description",
                table: "Series",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(1000)",
                oldMaxLength: 1000);

            migrationBuilder.AddColumn<string>(
                name: "CoverImageUrl",
                table: "Series",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DescriptionIt",
                table: "Series",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MangaDexId",
                table: "Series",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OriginalTitle",
                table: "Series",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PublicationYear",
                table: "Series",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TotalChapters",
                table: "Series",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TotalVolumes",
                table: "Series",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "UpdatedAt",
                table: "Series",
                type: "datetime2",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<string>(
                name: "MangaDexGroup",
                table: "Genres",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MangaDexTagId",
                table: "Genres",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AlterColumn<decimal>(
                name: "ChapterNumber",
                table: "Chapters",
                type: "decimal(18,2)",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddColumn<string>(
                name: "ChapterTitle",
                table: "Chapters",
                type: "nvarchar(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MangaDexChapterId",
                table: "Chapters",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "PublishedAt",
                table: "Chapters",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ScanlationGroup",
                table: "Chapters",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TotalPages",
                table: "Chapters",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Volume",
                table: "Chapters",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddForeignKey(
                name: "FK_TextBlocks_Panels_PanelId",
                table: "TextBlocks",
                column: "PanelId",
                principalTable: "Panels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_TextBlocks_Panels_PanelId",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "CoverImageUrl",
                table: "Series");

            migrationBuilder.DropColumn(
                name: "DescriptionIt",
                table: "Series");

            migrationBuilder.DropColumn(
                name: "MangaDexId",
                table: "Series");

            migrationBuilder.DropColumn(
                name: "OriginalTitle",
                table: "Series");

            migrationBuilder.DropColumn(
                name: "PublicationYear",
                table: "Series");

            migrationBuilder.DropColumn(
                name: "TotalChapters",
                table: "Series");

            migrationBuilder.DropColumn(
                name: "TotalVolumes",
                table: "Series");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "Series");

            migrationBuilder.DropColumn(
                name: "MangaDexGroup",
                table: "Genres");

            migrationBuilder.DropColumn(
                name: "MangaDexTagId",
                table: "Genres");

            migrationBuilder.DropColumn(
                name: "ChapterTitle",
                table: "Chapters");

            migrationBuilder.DropColumn(
                name: "MangaDexChapterId",
                table: "Chapters");

            migrationBuilder.DropColumn(
                name: "PublishedAt",
                table: "Chapters");

            migrationBuilder.DropColumn(
                name: "ScanlationGroup",
                table: "Chapters");

            migrationBuilder.DropColumn(
                name: "TotalPages",
                table: "Chapters");

            migrationBuilder.DropColumn(
                name: "Volume",
                table: "Chapters");

            migrationBuilder.AlterColumn<string>(
                name: "Description",
                table: "Series",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(2000)",
                oldMaxLength: 2000);

            migrationBuilder.AlterColumn<int>(
                name: "ChapterNumber",
                table: "Chapters",
                type: "int",
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "decimal(18,2)");

            migrationBuilder.AddForeignKey(
                name: "FK_TextBlocks_Panels_PanelId",
                table: "TextBlocks",
                column: "PanelId",
                principalTable: "Panels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
