using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MangaScanlationStudio.Migrations
{
    /// <inheritdoc />
    public partial class AddIsBoldToTextBlock : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsBold",
                table: "TextBlocks",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsBold",
                table: "TextBlocks");
        }
    }
}
