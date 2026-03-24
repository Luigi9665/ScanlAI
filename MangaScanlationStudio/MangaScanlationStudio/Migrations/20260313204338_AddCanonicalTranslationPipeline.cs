using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MangaScanlationStudio.Migrations
{
    /// <inheritdoc />
    public partial class AddCanonicalTranslationPipeline : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_TextBlocks_PanelId",
                table: "TextBlocks");

            migrationBuilder.AddColumn<string>(
                name: "CleanedText",
                table: "TextBlocks",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<double>(
                name: "Confidence",
                table: "TextBlocks",
                type: "float",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GradientEndHex",
                table: "TextBlocks",
                type: "nvarchar(7)",
                maxLength: 7,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GradientStartHex",
                table: "TextBlocks",
                type: "nvarchar(7)",
                maxLength: 7,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "NeedsReview",
                table: "TextBlocks",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "ReadingOrder",
                table: "TextBlocks",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "SourceBlockId",
                table: "TextBlocks",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TranslationGroupId",
                table: "TextBlocks",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsWatermarkReviewRequired",
                table: "Panels",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<double>(
                name: "WatermarkConfidence",
                table: "Panels",
                type: "float",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "TranslationGroups",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PanelId = table.Column<int>(type: "int", nullable: false),
                    SourceText = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    TranslatedText = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    SplitStrategy = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    NeedsReview = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TranslationGroups", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TranslationGroups_Panels_PanelId",
                        column: x => x.PanelId,
                        principalTable: "Panels",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_TextBlocks_PanelId_ReadingOrder",
                table: "TextBlocks",
                columns: new[] { "PanelId", "ReadingOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_TextBlocks_TranslationGroupId",
                table: "TextBlocks",
                column: "TranslationGroupId");

            migrationBuilder.CreateIndex(
                name: "IX_TranslationGroups_PanelId",
                table: "TranslationGroups",
                column: "PanelId");

            migrationBuilder.AddForeignKey(
                name: "FK_TextBlocks_TranslationGroups_TranslationGroupId",
                table: "TextBlocks",
                column: "TranslationGroupId",
                principalTable: "TranslationGroups",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_TextBlocks_TranslationGroups_TranslationGroupId",
                table: "TextBlocks");

            migrationBuilder.DropTable(
                name: "TranslationGroups");

            migrationBuilder.DropIndex(
                name: "IX_TextBlocks_PanelId_ReadingOrder",
                table: "TextBlocks");

            migrationBuilder.DropIndex(
                name: "IX_TextBlocks_TranslationGroupId",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "CleanedText",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "Confidence",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "GradientEndHex",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "GradientStartHex",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "NeedsReview",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "ReadingOrder",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "SourceBlockId",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "TranslationGroupId",
                table: "TextBlocks");

            migrationBuilder.DropColumn(
                name: "IsWatermarkReviewRequired",
                table: "Panels");

            migrationBuilder.DropColumn(
                name: "WatermarkConfidence",
                table: "Panels");

            migrationBuilder.CreateIndex(
                name: "IX_TextBlocks_PanelId",
                table: "TextBlocks",
                column: "PanelId");
        }
    }
}
