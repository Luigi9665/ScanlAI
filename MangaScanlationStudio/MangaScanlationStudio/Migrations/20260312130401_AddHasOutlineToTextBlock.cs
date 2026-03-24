using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MangaScanlationStudio.Migrations
{
    /// <inheritdoc />
    public partial class AddHasOutlineToTextBlock : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "HasOutline",
                table: "TextBlocks",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HasOutline",
                table: "TextBlocks");
        }
    }
}
